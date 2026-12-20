//! Deterministic exponential backoff lockout with automatic quiet-window reset.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LockoutPolicy {
    /// Failed attempts allowed with zero delay before backoff begins.
    pub grace_attempts: u32,
    /// First backoff delay in milliseconds (e.g., 2_000 ms).
    pub base_delay_ms: u64,
    /// Exponential growth factor per consecutive failure (e.g., 2).
    pub multiplier: u32,
    /// Maximum lockout duration cap in milliseconds (e.g., 86_400_000 ms = 24h).
    pub max_delay_ms: u64,
    /// Quiet window without failures after which the lockout counter auto-resets.
    pub auto_reset_quiet_ms: u64,
}

impl Default for LockoutPolicy {
    fn default() -> Self {
        Self {
            grace_attempts: 3,
            base_delay_ms: 2_000,
            multiplier: 2,
            max_delay_ms: 86_400_000,
            auto_reset_quiet_ms: 86_400_000,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct LockoutState {
    pub failed_attempts: u32,
    pub locked_until_ms: u64,
    pub last_failure_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LockoutEvaluation {
    pub state: LockoutState,
    pub is_locked: bool,
    pub remaining_ms: u64,
    pub auto_reset_applied: bool,
    pub next_delay_ms: u64,
}

/// Compute saturating exponential backoff delay for the N-th failure (1-indexed).
pub fn delay_for_failure(policy: &LockoutPolicy, failure_number: u32) -> u64 {
    if failure_number <= policy.grace_attempts {
        return 0;
    }
    let exp = failure_number - policy.grace_attempts - 1;
    let mult = (policy.multiplier.max(1)) as u64;
    let mut delay = policy.base_delay_ms;
    for _ in 0..exp {
        delay = delay.saturating_mul(mult);
        if delay >= policy.max_delay_ms {
            return policy.max_delay_ms;
        }
    }
    delay.min(policy.max_delay_ms)
}

/// Evaluate current lockout status at `now_ms`, applying auto-reset if the quiet window elapsed.
pub fn evaluate_lockout(
    state: LockoutState,
    policy: &LockoutPolicy,
    now_ms: u64,
) -> LockoutEvaluation {
    let mut cur = state;
    let mut auto_reset_applied = false;

    if cur.failed_attempts > 0
        && policy.auto_reset_quiet_ms > 0
        && now_ms >= cur.last_failure_ms.saturating_add(policy.auto_reset_quiet_ms)
    {
        cur = LockoutState::default();
        auto_reset_applied = true;
    }

    let remaining_ms = cur.locked_until_ms.saturating_sub(now_ms);
    let is_locked = remaining_ms > 0;
    let next_delay_ms = delay_for_failure(policy, cur.failed_attempts.saturating_add(1));

    LockoutEvaluation {
        state: cur,
        is_locked,
        remaining_ms,
        auto_reset_applied,
        next_delay_ms,
    }
}

/// Apply a failed authentication attempt at `now_ms`.
pub fn record_failure(
    state: LockoutState,
    policy: &LockoutPolicy,
    now_ms: u64,
) -> LockoutEvaluation {
    let eval = evaluate_lockout(state, policy, now_ms);
    let mut cur = eval.state;
    cur.failed_attempts = cur.failed_attempts.saturating_add(1);
    cur.last_failure_ms = now_ms;
    let delay = delay_for_failure(policy, cur.failed_attempts);
    cur.locked_until_ms = if delay > 0 {
        now_ms.saturating_add(delay)
    } else {
        0
    };
    let next_delay_ms = delay_for_failure(policy, cur.failed_attempts.saturating_add(1));
    LockoutEvaluation {
        state: cur,
        is_locked: delay > 0,
        remaining_ms: delay,
        auto_reset_applied: eval.auto_reset_applied,
        next_delay_ms,
    }
}

/// Reset lockout counters on verified authentication.
pub fn record_success() -> LockoutState {
    LockoutState::default()
}

/// Compute the exact upper bound on online authentication attempts an attacker can make
/// within `horizon_seconds` under the given exponential backoff lockout policy.
/// Assumes optimal attacker timing (instant submission the millisecond lockout expires,
/// and considers whether waiting for auto-reset could yield more attempts).
pub fn max_attempts_in_seconds(policy: &LockoutPolicy, horizon_seconds: u64) -> u64 {
    let horizon_ms = horizon_seconds.saturating_mul(1_000);
    if horizon_ms == 0 {
        return 0;
    }

    // Strategy A: continuous attack without waiting for auto-reset.
    let continuous = simulate_continuous(policy, horizon_ms);

    // Strategy B: burst up to k failures then wait for auto-reset, repeating.
    let mut best = continuous;
    if policy.auto_reset_quiet_ms > 0 && policy.auto_reset_quiet_ms < horizon_ms {
        for burst in 1..=32u32 {
            let mut cycle_ms: u64 = 0;
            for f in 1..burst {
                cycle_ms = cycle_ms.saturating_add(delay_for_failure(policy, f));
            }
            // After the burst-th failure, attacker waits max(delay(burst), auto_reset_quiet_ms)
            // before counters reset to 0.
            let tail_wait = delay_for_failure(policy, burst).max(policy.auto_reset_quiet_ms);
            cycle_ms = cycle_ms.saturating_add(tail_wait);
            if cycle_ms == 0 || cycle_ms > horizon_ms {
                continue;
            }
            let full_cycles = horizon_ms / cycle_ms;
            let rem_ms = horizon_ms % cycle_ms;
            let rem_attempts = simulate_continuous(policy, rem_ms);
            let total = full_cycles
                .saturating_mul(burst as u64)
                .saturating_add(rem_attempts);
            if total > best {
                best = total;
            }
        }
    }

    best
}

fn simulate_continuous(policy: &LockoutPolicy, horizon_ms: u64) -> u64 {
    let mut elapsed: u64 = 0;
    let mut attempts: u64 = 0;
    let mut failure_num: u32 = 0;
    loop {
        failure_num = failure_num.saturating_add(1);
        attempts = attempts.saturating_add(1);
        let delay = delay_for_failure(policy, failure_num);
        if delay >= policy.max_delay_ms && policy.max_delay_ms > 0 {
            let remaining = horizon_ms.saturating_sub(elapsed);
            let extra = remaining / policy.max_delay_ms;
            return attempts.saturating_add(extra);
        }
        if elapsed.saturating_add(delay) > horizon_ms {
            return attempts;
        }
        elapsed = elapsed.saturating_add(delay);
        if delay == 0 && attempts > (policy.grace_attempts as u64) + 1 {
            return attempts;
        }
    }
}
