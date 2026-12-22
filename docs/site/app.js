"use strict";

/*
 * Pazzle 2.2.0 documentation page.
 * Author: Prof Ash (ash@keyexchange.org)
 *
 * Every number used by the charts and reference tables lives in GEN below. It is
 * copied verbatim from the output of `make math-tables` (saved in docs/tools/),
 * which reads the compiled core
 * public/wasm/pazzle_core.wasm, core version 2.2.0,
 * SHA-256 b1bd034c15052f56da29dc40213e0db1a4b91f0a78d951d8b3caa2a50daefe80.
 * Nothing in GEN is typed by hand. Built with safe DOM calls only (no HTML strings).
 */
(function initPazzleDocs() {
  // GENERATOR-DATA:start (copied verbatim from the saved output of make math-tables)
  const GEN = {
    "states": {
      "head": [
        "Protocol",
        "Fields per move",
        "States per move (WASM)",
        "Bits per move",
        "Scene choices",
        "Scene bits"
      ],
      "rows": [
        [
          "1 (shape worlds)",
          "24 landmarks × 6 gestures × 8 views × 4 harmonics",
          "4,608",
          "12.169925",
          "6",
          "2.5850"
        ],
        [
          "2 (memory palaces)",
          "24 stations × 24 things × 6 actions × 8 views × 4 tints",
          "110,592",
          "16.754888",
          "10",
          "3.3219"
        ]
      ]
    },
    "comb-v1": {
      "head": [
        "Moves k",
        "Bits (WASM)",
        "log10 of space",
        "ASCII-95 chars",
        "Alnum-62 chars",
        "Lower+digit-36 chars",
        "PIN digits"
      ],
      "rows": [
        [
          "6",
          "75.6045",
          "22.76",
          "11.51",
          "12.70",
          "14.62",
          "22.76"
        ],
        [
          "7",
          "87.7744",
          "26.42",
          "13.36",
          "14.74",
          "16.98",
          "26.42"
        ],
        [
          "8",
          "99.9444",
          "30.09",
          "15.21",
          "16.79",
          "19.33",
          "30.09"
        ],
        [
          "9",
          "112.1143",
          "33.75",
          "17.06",
          "18.83",
          "21.69",
          "33.75"
        ],
        [
          "10",
          "124.2842",
          "37.41",
          "18.92",
          "20.87",
          "24.04",
          "37.41"
        ],
        [
          "11",
          "136.4541",
          "41.08",
          "20.77",
          "22.92",
          "26.39",
          "41.08"
        ],
        [
          "12",
          "148.6241",
          "44.74",
          "22.62",
          "24.96",
          "28.75",
          "44.74"
        ],
        [
          "13",
          "160.7940",
          "48.40",
          "24.47",
          "27.01",
          "31.10",
          "48.40"
        ],
        [
          "14",
          "172.9639",
          "52.07",
          "26.33",
          "29.05",
          "33.46",
          "52.07"
        ],
        [
          "15",
          "185.1338",
          "55.73",
          "28.18",
          "31.09",
          "35.81",
          "55.73"
        ],
        [
          "16",
          "197.3038",
          "59.39",
          "30.03",
          "33.14",
          "38.16",
          "59.39"
        ]
      ]
    },
    "comb-v1-rhythm": {
      "head": [
        "Moves k",
        "Bits (WASM)",
        "log10 of space",
        "ASCII-95 chars",
        "Alnum-62 chars",
        "Lower+digit-36 chars",
        "PIN digits"
      ],
      "rows": [
        [
          "6",
          "83.5293",
          "25.14",
          "12.71",
          "14.03",
          "16.16",
          "25.14"
        ],
        [
          "7",
          "97.2842",
          "29.29",
          "14.81",
          "16.34",
          "18.82",
          "29.29"
        ],
        [
          "8",
          "111.0391",
          "33.43",
          "16.90",
          "18.65",
          "21.48",
          "33.43"
        ],
        [
          "9",
          "124.7940",
          "37.57",
          "18.99",
          "20.96",
          "24.14",
          "37.57"
        ],
        [
          "10",
          "138.5489",
          "41.71",
          "21.09",
          "23.27",
          "26.80",
          "41.71"
        ],
        [
          "11",
          "152.3038",
          "45.85",
          "23.18",
          "25.58",
          "29.46",
          "45.85"
        ],
        [
          "12",
          "166.0587",
          "49.99",
          "25.28",
          "27.89",
          "32.12",
          "49.99"
        ],
        [
          "13",
          "179.8135",
          "54.13",
          "27.37",
          "30.20",
          "34.78",
          "54.13"
        ],
        [
          "14",
          "193.5684",
          "58.27",
          "29.46",
          "32.51",
          "37.44",
          "58.27"
        ],
        [
          "15",
          "207.3233",
          "62.41",
          "31.56",
          "34.82",
          "40.10",
          "62.41"
        ],
        [
          "16",
          "221.0782",
          "66.55",
          "33.65",
          "37.13",
          "42.76",
          "66.55"
        ]
      ]
    },
    "comb-v2": {
      "head": [
        "Moves k",
        "Bits (WASM)",
        "log10 of space",
        "ASCII-95 chars",
        "Alnum-62 chars",
        "Lower+digit-36 chars",
        "PIN digits"
      ],
      "rows": [
        [
          "6",
          "103.8513",
          "31.26",
          "15.81",
          "17.44",
          "20.09",
          "31.26"
        ],
        [
          "7",
          "120.6061",
          "36.31",
          "18.36",
          "20.26",
          "23.33",
          "36.31"
        ],
        [
          "8",
          "137.3610",
          "41.35",
          "20.91",
          "23.07",
          "26.57",
          "41.35"
        ],
        [
          "9",
          "154.1159",
          "46.39",
          "23.46",
          "25.88",
          "29.81",
          "46.39"
        ],
        [
          "10",
          "170.8708",
          "51.44",
          "26.01",
          "28.70",
          "33.05",
          "51.44"
        ],
        [
          "11",
          "187.6257",
          "56.48",
          "28.56",
          "31.51",
          "36.29",
          "56.48"
        ],
        [
          "12",
          "204.3806",
          "61.52",
          "31.11",
          "34.33",
          "39.53",
          "61.52"
        ],
        [
          "13",
          "221.1355",
          "66.57",
          "33.66",
          "37.14",
          "42.77",
          "66.57"
        ],
        [
          "14",
          "237.8904",
          "71.61",
          "36.21",
          "39.95",
          "46.01",
          "71.61"
        ],
        [
          "15",
          "254.6452",
          "76.66",
          "38.76",
          "42.77",
          "49.26",
          "76.66"
        ],
        [
          "16",
          "271.4001",
          "81.70",
          "41.31",
          "45.58",
          "52.50",
          "81.70"
        ]
      ]
    },
    "comb-v2-rhythm": {
      "head": [
        "Moves k",
        "Bits (WASM)",
        "log10 of space",
        "ASCII-95 chars",
        "Alnum-62 chars",
        "Lower+digit-36 chars",
        "PIN digits"
      ],
      "rows": [
        [
          "6",
          "111.7761",
          "33.65",
          "17.01",
          "18.77",
          "21.62",
          "33.65"
        ],
        [
          "7",
          "130.1159",
          "39.17",
          "19.80",
          "21.85",
          "25.17",
          "39.17"
        ],
        [
          "8",
          "148.4558",
          "44.69",
          "22.60",
          "24.93",
          "28.72",
          "44.69"
        ],
        [
          "9",
          "166.7956",
          "50.21",
          "25.39",
          "28.01",
          "32.26",
          "50.21"
        ],
        [
          "10",
          "185.1355",
          "55.73",
          "28.18",
          "31.09",
          "35.81",
          "55.73"
        ],
        [
          "11",
          "203.4753",
          "61.25",
          "30.97",
          "34.17",
          "39.36",
          "61.25"
        ],
        [
          "12",
          "221.8152",
          "66.77",
          "33.76",
          "37.25",
          "42.90",
          "66.77"
        ],
        [
          "13",
          "240.1550",
          "72.29",
          "36.55",
          "40.33",
          "46.45",
          "72.29"
        ],
        [
          "14",
          "258.4949",
          "77.81",
          "39.35",
          "43.41",
          "50.00",
          "77.81"
        ],
        [
          "15",
          "276.8347",
          "83.34",
          "42.14",
          "46.49",
          "53.55",
          "83.34"
        ],
        [
          "16",
          "295.1746",
          "88.86",
          "44.93",
          "49.57",
          "57.09",
          "88.86"
        ]
      ]
    },
    "comb-compare": {
      "head": [
        "Moves k",
        "v1 bits",
        "v2 bits",
        "v2 minus v1",
        "v1 + rhythm",
        "v2 + rhythm",
        "v2 minus v1 (rhythm)"
      ],
      "rows": [
        [
          "6",
          "75.60",
          "103.85",
          "+28.25",
          "83.53",
          "111.78",
          "+28.25"
        ],
        [
          "7",
          "87.77",
          "120.61",
          "+32.83",
          "97.28",
          "130.12",
          "+32.83"
        ],
        [
          "8",
          "99.94",
          "137.36",
          "+37.42",
          "111.04",
          "148.46",
          "+37.42"
        ],
        [
          "9",
          "112.11",
          "154.12",
          "+42.00",
          "124.79",
          "166.80",
          "+42.00"
        ],
        [
          "10",
          "124.28",
          "170.87",
          "+46.59",
          "138.55",
          "185.14",
          "+46.59"
        ],
        [
          "11",
          "136.45",
          "187.63",
          "+51.17",
          "152.30",
          "203.48",
          "+51.17"
        ],
        [
          "12",
          "148.62",
          "204.38",
          "+55.76",
          "166.06",
          "221.82",
          "+55.76"
        ],
        [
          "13",
          "160.79",
          "221.14",
          "+60.34",
          "179.81",
          "240.16",
          "+60.34"
        ],
        [
          "14",
          "172.96",
          "237.89",
          "+64.93",
          "193.57",
          "258.49",
          "+64.93"
        ],
        [
          "15",
          "185.13",
          "254.65",
          "+69.51",
          "207.32",
          "276.83",
          "+69.51"
        ],
        [
          "16",
          "197.30",
          "271.40",
          "+74.10",
          "221.08",
          "295.17",
          "+74.10"
        ]
      ]
    },
    "union": {
      "head": [
        "Protocol",
        "Rhythm",
        "Bits over all lengths 6..16",
        "Number of sequences"
      ],
      "rows": [
        [
          "1",
          "off",
          "197.3041",
          "2.48 × 10^59"
        ],
        [
          "1",
          "on",
          "221.0783",
          "3.56 × 10^66"
        ],
        [
          "2",
          "off",
          "271.4001",
          "5.01 × 10^81"
        ],
        [
          "2",
          "on",
          "295.1746",
          "7.18 × 10^88"
        ]
      ]
    },
    "examples": {
      "head": [
        "Journey (8 moves unless noted)",
        "Ceiling bits",
        "Effective bits",
        "Tier",
        "Stations",
        "Things",
        "Actions",
        "Views",
        "Tints"
      ],
      "rows": [
        [
          "Walk order 0-7, new thing each step, one action, view and tint",
          "137.36",
          "65.88",
          "good",
          "8",
          "8",
          "1",
          "1",
          "1"
        ],
        [
          "Same as above, but actions, views and tints vary",
          "137.36",
          "119.42",
          "maximum",
          "8",
          "8",
          "6",
          "8",
          "4"
        ],
        [
          "Walk order 0-7 with varied fields, but only two things",
          "137.36",
          "108.42",
          "maximum",
          "8",
          "2",
          "6",
          "8",
          "4"
        ],
        [
          "Stations jump between zones, new things, varied fields",
          "137.36",
          "133.87",
          "maximum",
          "8",
          "8",
          "6",
          "8",
          "4"
        ],
        [
          "Every station in the first zone (0-5), new things, varied fields",
          "137.36",
          "129.05",
          "maximum",
          "6",
          "8",
          "6",
          "8",
          "4"
        ],
        [
          "Zone-jumping journey above with rhythm on",
          "148.46",
          "144.83",
          "maximum",
          "8",
          "8",
          "6",
          "8",
          "4"
        ],
        [
          "16 moves, no repeated station or thing, rhythm on",
          "295.17",
          "288.23",
          "maximum",
          "16",
          "16",
          "6",
          "8",
          "4"
        ]
      ]
    },
    "monte-carlo": {
      "head": [
        "Cohort",
        "k",
        "Unique commitments",
        "Collisions",
        "Mean ceiling bits",
        "Mean effective bits",
        "Min",
        "5th pct",
        "Median",
        ">= 50 bits",
        ">= 60 bits",
        ">= 78 bits"
      ],
      "rows": [
        [
          "v1 uniform",
          "8",
          "10,000",
          "0",
          "99.94",
          "85.01",
          "66.28",
          "77.69",
          "85.26",
          "100.00%",
          "100.00%",
          "94.23%"
        ],
        [
          "v1 uniform, rhythm on",
          "8",
          "10,000",
          "0",
          "111.04",
          "95.03",
          "75.77",
          "87.65",
          "95.28",
          "100.00%",
          "100.00%",
          "99.97%"
        ],
        [
          "v1 biased: one cluster, fixed view, 85% Tap, one harmonic",
          "8",
          "10,000",
          "0",
          "99.94",
          "38.68",
          "21.11",
          "31.30",
          "39.32",
          "0.16%",
          "0.00%",
          "0.00%"
        ],
        [
          "v2 uniform",
          "6",
          "10,000",
          "0",
          "103.85",
          "90.28",
          "69.30",
          "83.16",
          "90.51",
          "100.00%",
          "100.00%",
          "99.65%"
        ],
        [
          "v2 uniform",
          "8",
          "10,000",
          "0",
          "137.36",
          "119.34",
          "98.75",
          "110.80",
          "119.60",
          "100.00%",
          "100.00%",
          "100.00%"
        ],
        [
          "v2 uniform, rhythm on",
          "8",
          "10,000",
          "0",
          "148.46",
          "129.32",
          "109.86",
          "120.76",
          "129.61",
          "100.00%",
          "100.00%",
          "100.00%"
        ],
        [
          "v2 uniform",
          "10",
          "10,000",
          "0",
          "170.87",
          "148.11",
          "121.09",
          "138.76",
          "148.37",
          "100.00%",
          "100.00%",
          "100.00%"
        ],
        [
          "v2 uniform",
          "16",
          "10,000",
          "0",
          "271.40",
          "233.28",
          "206.61",
          "221.97",
          "233.54",
          "100.00%",
          "100.00%",
          "100.00%"
        ],
        [
          "v2 walk order, new things, one action, view and tint",
          "8",
          "10,000",
          "0",
          "137.36",
          "65.88",
          "65.88",
          "65.88",
          "65.88",
          "100.00%",
          "100.00%",
          "0.00%"
        ],
        [
          "v2 walk order, other fields random",
          "8",
          "10,000",
          "0",
          "137.36",
          "107.57",
          "90.24",
          "100.04",
          "107.83",
          "100.00%",
          "100.00%",
          "100.00%"
        ],
        [
          "v2 random stations, only two things",
          "8",
          "10,000",
          "0",
          "137.36",
          "106.58",
          "87.26",
          "98.54",
          "106.86",
          "100.00%",
          "100.00%",
          "100.00%"
        ],
        [
          "v2 all stations in one zone",
          "8",
          "10,000",
          "0",
          "137.36",
          "111.90",
          "91.97",
          "103.32",
          "112.12",
          "100.00%",
          "100.00%",
          "100.00%"
        ]
      ]
    },
    "lockout-schedule": {
      "head": [
        "Failure number",
        "Enterprise Standard",
        "High Assurance",
        "Interactive Demo Window"
      ],
      "rows": [
        [
          "1",
          "0 (grace)",
          "0 (grace)",
          "0 (grace)"
        ],
        [
          "2",
          "0 (grace)",
          "0 (grace)",
          "0 (grace)"
        ],
        [
          "3",
          "0 (grace)",
          "5 s",
          "2 s"
        ],
        [
          "4",
          "2 s",
          "15 s",
          "4 s"
        ],
        [
          "5",
          "4 s",
          "45 s",
          "8 s"
        ],
        [
          "6",
          "8 s",
          "2.3 min",
          "16 s"
        ],
        [
          "7",
          "16 s",
          "6.8 min",
          "32 s"
        ],
        [
          "8",
          "32 s",
          "20.3 min",
          "32 s"
        ],
        [
          "9",
          "1.1 min",
          "1.01 h",
          "32 s"
        ],
        [
          "10",
          "2.1 min",
          "3.04 h",
          "32 s"
        ],
        [
          "12",
          "8.5 min",
          "24.00 h",
          "32 s"
        ],
        [
          "16",
          "2.28 h",
          "24.00 h",
          "32 s"
        ],
        [
          "20",
          "24.00 h",
          "24.00 h",
          "32 s"
        ]
      ]
    },
    "online": {
      "head": [
        "Policy",
        "Settings",
        "Max attempts / day",
        "Max attempts / year",
        "Max attempts / 100 years",
        "P(breach, 100 y) at 50 bits",
        "P(breach, 100 y) at 60 bits",
        "P(breach, 100 y) at 78 bits",
        "P(breach, 100 y) at 100 bits",
        "P(breach, 100 y) at 120 bits"
      ],
      "rows": [
        [
          "Enterprise Standard",
          "g=3, b=2 s, r=2, cap=24 h, reset=24 h",
          "19",
          "5,346",
          "533,810",
          "4.741 × 10^-10",
          "4.630 × 10^-13",
          "1.766 × 10^-18",
          "4.211 × 10^-25",
          "4.016 × 10^-31"
        ],
        [
          "High Assurance",
          "g=2, b=5 s, r=3, cap=24 h, reset=48 h",
          "12",
          "1,839",
          "183,481",
          "1.630 × 10^-10",
          "1.591 × 10^-13",
          "6.071 × 10^-19",
          "1.447 × 10^-25",
          "1.380 × 10^-31"
        ],
        [
          "Interactive Demo Window",
          "g=2, b=2 s, r=2, cap=32 s, reset=20 s",
          "16,619",
          "6,068,771",
          "606,876,926",
          "5.390 × 10^-7",
          "5.264 × 10^-10",
          "2.008 × 10^-15",
          "4.787 × 10^-22",
          "4.566 × 10^-28"
        ]
      ]
    },
    "headline": {
      "head": [
        "Journey",
        "Effective bits",
        "Max online attempts in 100 years",
        "P(breach, 100 y)",
        "About 1 in"
      ],
      "rows": [
        [
          "Enterprise floor",
          "60.00",
          "533,810",
          "4.630 × 10^-13",
          "2.16 × 10^12"
        ],
        [
          "v2 walk order, new things, one action, view and tint (mean)",
          "65.88",
          "533,810",
          "7.835 × 10^-15",
          "1.28 × 10^14"
        ],
        [
          "v1 uniform 8 moves (mean)",
          "85.01",
          "533,810",
          "1.368 × 10^-20",
          "7.31 × 10^19"
        ],
        [
          "v2 uniform 8 moves (mean)",
          "119.34",
          "533,810",
          "6.358 × 10^-31",
          "1.57 × 10^30"
        ]
      ]
    },
    "offline": {
      "head": [
        "Effective bits H",
        "Expected guesses 2^(H-1)",
        "Expected time at 10^6 Argon2id guesses/s",
        "Multiple of universe age (1.38 × 10^10 y)"
      ],
      "rows": [
        [
          "50 bits (demo floor)",
          "5.63 × 10^14",
          "18 years",
          "1.29 × 10^-9"
        ],
        [
          "60 bits (Enterprise floor)",
          "5.76 × 10^17",
          "18,267 years",
          "1.32 × 10^-6"
        ],
        [
          "78 bits (High Assurance floor)",
          "1.51 × 10^23",
          "4.79 × 10^9 years",
          "3.47 × 10^-1"
        ],
        [
          "85.01 bits (mean uniform 8-move v1 sequence, above)",
          "1.95 × 10^25",
          "6.18 × 10^11 years",
          "4.48 × 10^1"
        ],
        [
          "100 bits",
          "6.34 × 10^29",
          "2.01 × 10^16 years",
          "1.46 × 10^6"
        ],
        [
          "119.34 bits (mean uniform 8-move v2 journey, above)",
          "4.20 × 10^35",
          "1.33 × 10^22 years",
          "9.64 × 10^11"
        ],
        [
          "124 bits",
          "1.06 × 10^37",
          "3.37 × 10^23 years",
          "2.44 × 10^13"
        ]
      ]
    },
    "checks": {
      "head": [
        "Check",
        "Largest difference",
        "Result"
      ],
      "rows": [
        [
          "WASM combinatorial bits vs closed form log2(S) + k·log2(M) + (k-1)·log2(3), k = 6..16",
          "0.00e+0",
          "exact match"
        ],
        [
          "WASM offline crack time vs (H-1)·log10(2) - log10(R·year), every evaluated journey",
          "6.49e-5",
          "match within output rounding (< 1e-4)"
        ],
        [
          "WASM online breach probability vs attempts(100 y) / 2^H, relative, every evaluated journey",
          "3.51e-5",
          "match within output rounding (< 1e-4)"
        ]
      ]
    },
    "random-journey": {
      "head": [
        "Target bits",
        "Moves k",
        "True bits, place kept",
        "True bits, random place",
        "Meets target",
        "Meter estimate, mean",
        "Meter estimate, lowest"
      ],
      "rows": [
        [
          "64",
          "6",
          "100.53",
          "103.85",
          "yes",
          "90.22",
          "77.25"
        ],
        [
          "80",
          "6",
          "100.53",
          "103.85",
          "yes",
          "90.26",
          "73.75"
        ],
        [
          "100",
          "6",
          "100.53",
          "103.85",
          "yes",
          "90.15",
          "77.54"
        ],
        [
          "128",
          "8",
          "134.04",
          "137.36",
          "yes",
          "119.36",
          "101.99"
        ],
        [
          "160",
          "10",
          "167.55",
          "170.87",
          "yes",
          "147.98",
          "129.27"
        ],
        [
          "192",
          "12",
          "201.06",
          "204.38",
          "yes",
          "177.00",
          "153.74"
        ],
        [
          "256",
          "16",
          "268.08",
          "271.40",
          "yes",
          "233.40",
          "208.10"
        ]
      ]
    }
  };
  // GENERATOR-DATA:end

  // Release shown in the header badge. Keep in step with VERSION (SemVer lockstep).
  const APP_VERSION = "2.2.0";

  // Headline figures: every [data-bind] element is filled from GEN at load time.
  // The HTML holds an em dash until then.
  function genCell(key, match, column) {
    const spec = GEN[key];
    if (!spec) return null;
    const col = typeof column === "number" ? column : spec.head.indexOf(column);
    const row = spec.rows.find(match);
    return row && col >= 0 ? row[col] : null;
  }
  const twoDp = (text) => (text === null ? null : Number(String(text).replace(/,/g, "")).toFixed(2));
  const BINDINGS = {
    version: () => APP_VERSION,
    "states-v1": () => genCell("states", (r) => r[0].startsWith("1 "), "States per move (WASM)"),
    "states-v2": () => genCell("states", (r) => r[0].startsWith("2 "), "States per move (WASM)"),
    "ceiling-v1-k8": () => twoDp(genCell("comb-v1", (r) => r[0] === "8", 1)),
    "ceiling-v2-k8": () => twoDp(genCell("comb-v2", (r) => r[0] === "8", 1)),
    "mc-v1-k8": () => genCell("monte-carlo", (r) => r[0] === "v1 uniform" && r[1] === "8", "Mean effective bits"),
    "mc-v2-k8": () => genCell("monte-carlo", (r) => r[0] === "v2 uniform" && r[1] === "8", "Mean effective bits"),
    "online-100y": () => genCell("online", (r) => r[0] === "Enterprise Standard", "Max attempts / 100 years"),
  };
  document.querySelectorAll("[data-bind]").forEach((el) => {
    const read = BINDINGS[el.getAttribute("data-bind")];
    const value = read ? read() : null;
    if (value !== null && value !== undefined) el.textContent = String(value);
  });

  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    appendAll(node, children);
    return node;
  }

  function svg(tag, attrs, children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    appendAll(node, children);
    return node;
  }

  function appendAll(node, children) {
    if (children === undefined || children === null) return;
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
      if (child === undefined || child === null) continue;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }

  function num(text) {
    return Number.parseFloat(String(text).replace(/,/g, ""));
  }

  let uid = 0;
  function nextId(prefix) {
    uid += 1;
    return `${prefix}-${uid}`;
  }

  // Replace "v1 ..." / "v2 ..." cohort prefixes with plain words.
  function protocolName(label) {
    return String(label)
      .replace(/^v1\b\s*/, "Protocol 1: ")
      .replace(/^v2\b\s*/, "Protocol 2: ");
  }

  // ---------------------------------------------------------------- Theme
  const root = document.documentElement;
  const themeBtn = document.getElementById("theme-toggle");
  const THEME_KEY = "pazzle-docs-theme";
  const darkQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function storedTheme() {
    try {
      const value = window.localStorage.getItem(THEME_KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch (_err) {
      return null;
    }
  }

  function applyTheme(next) {
    root.setAttribute("data-theme", next);
    if (themeBtn) themeBtn.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
  }

  // A link can ask for a theme with ?theme=dark or ?theme=light (only these two values are accepted).
  function linkedTheme() {
    try {
      const value = new URLSearchParams(window.location.search).get("theme");
      return value === "dark" || value === "light" ? value : null;
    } catch (_err) {
      return null;
    }
  }

  applyTheme(linkedTheme() || storedTheme() || (darkQuery && darkQuery.matches ? "dark" : "light"));

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch (_err) {
        // Storage can be unavailable (private mode); the choice then lasts for this visit only.
      }
    });
  }
  if (darkQuery && typeof darkQuery.addEventListener === "function") {
    darkQuery.addEventListener("change", (event) => {
      if (!storedTheme()) applyTheme(event.matches ? "dark" : "light");
    });
  }

  // ------------------------------------------------------- Expand / collapse
  const panels = Array.from(document.querySelectorAll("details.doc-panel"));
  const expandAllBtn = document.getElementById("expand-all");
  const collapseAllBtn = document.getElementById("collapse-all");
  if (expandAllBtn) {
    expandAllBtn.addEventListener("click", () => {
      panels.forEach((p) => {
        p.open = true;
      });
    });
  }
  if (collapseAllBtn) {
    collapseAllBtn.addEventListener("click", () => {
      panels.forEach((p) => {
        p.open = false;
      });
    });
  }

  // Following a link into a closed panel opens it.
  function openForHash() {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    const panel = target.closest("details.doc-panel");
    if (panel) panel.open = true;
  }
  window.addEventListener("hashchange", openForHash);
  openForHash();

  // ------------------------------------------------------------ Reference tables
  function cellContent(text) {
    const parts = String(text).split(/10\^(-?\d+)/);
    if (parts.length === 1) return [String(text)];
    const out = [];
    for (let i = 0; i < parts.length; i += 1) {
      if (i % 2 === 0) {
        if (parts[i]) out.push(parts[i]);
      } else {
        out.push("10");
        out.push(el("sup", null, parts[i]));
      }
    }
    return out;
  }

  function isNumeric(text) {
    return /^[+\-−]?[\d.,]+(\s|%|$)/.test(String(text)) || String(text).includes("10^");
  }

  function buildTable(spec, captionText) {
    const numericCols = spec.head.map((_h, col) => {
      const vals = spec.rows.map((r) => r[col]);
      return vals.filter(isNumeric).length > vals.length / 2;
    });
    const table = el("table");
    if (captionText) table.appendChild(el("caption", { class: "sr-only" }, captionText));
    const headRow = el("tr");
    spec.head.forEach((h, col) => {
      headRow.appendChild(el("th", { scope: "col", class: numericCols[col] ? "num" : "" }, cellContent(h)));
    });
    table.appendChild(el("thead", null, headRow));
    const body = el("tbody");
    spec.rows.forEach((row) => {
      const tr = el("tr");
      row.forEach((cell, col) => {
        const cls = numericCols[col] ? "num tabular" : "";
        const content = cell.includes("=") ? el("code", null, cell) : cellContent(cell);
        tr.appendChild(el(col === 0 ? "th" : "td", col === 0 ? { scope: "row", class: cls } : { class: cls }, content));
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    return el("div", { class: "table-scroll" }, table);
  }

  document.querySelectorAll(".table-slot[data-gen]").forEach((slot) => {
    const spec = GEN[slot.getAttribute("data-gen")];
    if (!spec) {
      slot.replaceChildren(el("p", { class: "note" }, "This table is missing from the generator output."));
      return;
    }
    const heading = slot.previousElementSibling;
    const caption = heading && /^H\d$/.test(heading.tagName) ? heading.textContent : "";
    slot.replaceChildren(buildTable(spec, caption));
  });

  // Hidden data table that mirrors a chart for screen readers.
  function srTable(caption, head, rows) {
    const spec = { head, rows: rows.map((r) => r.map(String)) };
    const wrap = buildTable(spec, caption);
    wrap.classList.add("sr-only");
    return wrap;
  }

  function chartRoot(viewBox, titleText, captionId, extraClass) {
    const titleId = nextId("chart-title");
    const node = svg("svg", {
      viewBox,
      class: extraClass ? `chart ${extraClass}` : "chart",
      role: "img",
      "aria-labelledby": captionId ? `${titleId} ${captionId}` : titleId,
      focusable: "false",
    });
    node.appendChild(svg("title", { id: titleId }, titleText));
    return node;
  }

  // ------------------------------------------------------- 1. Palace journey
  const palaceSlot = document.getElementById("palace-diagram-slot");
  // Illustration only: a made-up journey that jumps between zones. Not a real key.
  const SAMPLE_JOURNEY = [2, 9, 15, 20, 4, 13, 18, 23];
  // Family Home zone names, as in src/scenes/palaces/home.ts.
  const ZONE_NAMES = ["Zone 1, hall", "Zone 2, living room", "Zone 3, stairs and landing", "Zone 4, bedroom"];

  function renderPalace() {
    if (!palaceSlot) return;
    const cx = 330;
    const cy = 215;
    const r = 150;
    const node = chartRoot(
      "0 0 660 430",
      "One palace: 24 stations in 4 zones on a clockwise walk, with a sample journey",
      "palace-diagram-caption",
      "chart-palace",
    );
    // Geometry uses SVG rotate() transforms: each element is drawn at the top of the ring
    // (cx, cy - radius) inside a group rotated about the centre, and text is counter-rotated
    // so it stays upright. Station i sits at i x 15 degrees clockwise from the top.
    const STEP_DEG = 15;
    const rot = (deg, ox = cx, oy = cy) => `rotate(${deg} ${ox} ${oy})`;
    /** Group rotated about the ring centre; children are placed at the top of the ring. */
    const ringGroup = (deg, attrs = {}) => svg("g", { ...attrs, transform: rot(deg) });
    /** Upright text at the top of the ring (y offset below the anchor point), inside a ringGroup(deg). */
    const ringText = (deg, radius, label, attrs = {}) =>
      svg("text", { ...attrs, x: cx, y: cy - radius + 4, transform: rot(-deg, cx, cy - radius) }, label);
    /** Arc from fromDeg to toDeg (clockwise from the top) as a dashed circle turned into place. */
    const ringArc = (fromDeg, toDeg, radius, cls) =>
      svg("circle", {
        cx,
        cy,
        r: radius,
        pathLength: "360",
        "stroke-dasharray": `${toDeg - fromDeg} 360`,
        transform: rot(fromDeg - 90),
        class: cls,
      });

    // Zones as thick arcs behind the stations.
    for (let z = 0; z < 4; z += 1) {
      node.appendChild(ringArc(z * 90 - 6.5, z * 90 + 5 * STEP_DEG + 6.5, r, `zone-arc zone-${z + 1}`));
      const deg = (z * 6 + 2.5) * STEP_DEG;
      const g = ringGroup(deg);
      g.appendChild(ringText(deg, r + 52, ZONE_NAMES[z], { "text-anchor": deg < 180 ? "start" : "end", class: "zone-label" }));
      node.appendChild(g);
    }

    // Walk direction arrow just inside the ring: an arc from -28 to +28 degrees, with the
    // arrow head drawn at the end of the arc pointing clockwise.
    const arrowR = r - 34;
    node.appendChild(ringArc(-28, 28, arrowR, "walk-arrow"));
    const head = ringGroup(28);
    head.appendChild(
      svg("path", {
        d: `M ${cx - 8.4} ${cy - arrowR - 7} L ${cx + 5.6} ${cy - arrowR} L ${cx - 8.4} ${cy - arrowR + 7} z`,
        class: "arrow-fill",
      }),
    );
    node.appendChild(head);
    node.appendChild(svg("text", { x: cx, y: cy - r + 58, "text-anchor": "middle", class: "chart-note" }, "walk direction"));

    // Sample journey path. Its curves need station coordinates, so the 24 directions are
    // built by turning the top direction 15 degrees at a time with an exact rotation matrix
    // (cos 15 = (sqrt 6 + sqrt 2) / 4, sin 15 = (sqrt 6 - sqrt 2) / 4).
    const C15 = (Math.sqrt(6) + Math.sqrt(2)) / 4;
    const S15 = (Math.sqrt(6) - Math.sqrt(2)) / 4;
    const dirs = [{ x: 0, y: -1 }];
    for (let i = 1; i < 24; i += 1) {
      const u = dirs[i - 1];
      dirs.push({ x: u.x * C15 - u.y * S15, y: u.x * S15 + u.y * C15 });
    }
    const pts = SAMPLE_JOURNEY.map((s) => ({ x: cx + r * dirs[s].x, y: cy + r * dirs[s].y }));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i += 1) {
      const midX = (pts[i - 1].x + pts[i].x) / 2;
      const midY = (pts[i - 1].y + pts[i].y) / 2;
      const qx = midX + (cx - midX) * 0.35;
      const qy = midY + (cy - midY) * 0.35;
      d += ` Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
    }
    node.appendChild(svg("path", { d, pathLength: "1", class: "journey-path draw" }));

    // Stations.
    for (let i = 0; i < 24; i += 1) {
      const deg = i * STEP_DEG;
      const step = SAMPLE_JOURNEY.indexOf(i);
      const g = ringGroup(deg, { class: step >= 0 ? "station is-visited" : "station" });
      g.appendChild(svg("title", null, step >= 0 ? `Station ${i}, step ${step + 1} of the sample journey` : `Station ${i}`));
      g.appendChild(svg("circle", { cx, cy: cy - r, r: 14, class: "station-dot" }));
      g.appendChild(ringText(deg, r, String(i), { "text-anchor": "middle", class: "station-num" }));
      node.appendChild(g);
    }

    // Step badges outside the ring, appearing in order. The rotation sits on an outer group
    // so the pop-in animation (a CSS transform) on the inner group does not replace it.
    SAMPLE_JOURNEY.forEach((s, idx) => {
      const deg = s * STEP_DEG;
      const outer = ringGroup(deg);
      const g = svg("g", { class: `step-badge pop delay-${idx + 1}` });
      g.appendChild(svg("circle", { cx, cy: cy - (r + 25), r: 10 }));
      g.appendChild(ringText(deg, r + 25, String(idx + 1), { "text-anchor": "middle" }));
      outer.appendChild(g);
      node.appendChild(outer);
    });

    node.appendChild(svg("rect", { x: cx - 78, y: cy - 26, width: 156, height: 52, rx: 10, class: "center-plate" }));
    node.appendChild(svg("text", { x: cx, y: cy - 4, "text-anchor": "middle", class: "center-title" }, "24 stations"));
    node.appendChild(svg("text", { x: cx, y: cy + 16, "text-anchor": "middle", class: "chart-note" }, "Family Home example"));

    const rows = SAMPLE_JOURNEY.map((s, idx) => [idx + 1, s, ZONE_NAMES[Math.floor(s / 6)]]);
    palaceSlot.replaceChildren(node, srTable("Sample journey steps (illustration only)", ["Step", "Station", "Zone"], rows));
  }
  renderPalace();
  const replayBtn = document.getElementById("palace-replay");
  if (replayBtn) replayBtn.addEventListener("click", renderPalace);

  // --------------------------------------------- 2. State space (ceiling bits)
  const spaceSlot = document.getElementById("space-chart-slot");
  if (spaceSlot && GEN["comb-v1"] && GEN["comb-v2"]) {
    const series = [
      { key: "comb-v2-rhythm", name: "Protocol 2, rhythm on", cls: "line-v2 dashed", dot: "dot-v2" },
      { key: "comb-v2", name: "Protocol 2", cls: "line-v2", dot: "dot-v2" },
      { key: "comb-v1-rhythm", name: "Protocol 1, rhythm on", cls: "line-v1 dashed", dot: "dot-v1" },
      { key: "comb-v1", name: "Protocol 1", cls: "line-v1", dot: "dot-v1" },
    ].map((s) => ({ ...s, points: GEN[s.key].rows.map((row) => ({ k: num(row[0]), bits: num(row[1]), label: row[1] })) }));

    const W = 720;
    const H = 360;
    const m = { l: 56, r: 215, t: 18, b: 52 };
    const xs = (k) => m.l + ((k - 6) / 10) * (W - m.l - m.r);
    const ys = (b) => H - m.b - (b / 300) * (H - m.t - m.b);
    const node = chartRoot(`0 0 ${W} ${H}`, "Ceiling bits by number of moves, protocol 1 and protocol 2", "space-chart-caption");

    for (let b = 0; b <= 300; b += 50) {
      node.appendChild(svg("line", { x1: m.l, x2: W - m.r, y1: ys(b), y2: ys(b), class: "grid" }));
      node.appendChild(svg("text", { x: m.l - 8, y: ys(b) + 4, "text-anchor": "end", class: "axis-label" }, String(b)));
    }
    for (let k = 6; k <= 16; k += 1) {
      node.appendChild(svg("text", { x: xs(k), y: H - m.b + 18, "text-anchor": "middle", class: "axis-label" }, String(k)));
    }
    node.appendChild(svg("text", { x: (m.l + W - m.r) / 2, y: H - 10, "text-anchor": "middle", class: "axis-title" }, "Moves in the journey"));
    node.appendChild(
      svg("text", { x: 14, y: (m.t + H - m.b) / 2, "text-anchor": "middle", class: "axis-title", transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, "Bits"),
    );

    series.forEach((s) => {
      const d = s.points.map((p, i) => `${i ? "L" : "M"} ${xs(p.k).toFixed(1)} ${ys(p.bits).toFixed(1)}`).join(" ");
      const dashed = s.cls.includes("dashed");
      node.appendChild(
        svg("path", dashed ? { d, class: `series ${s.cls} fade` } : { d, pathLength: "1", class: `series ${s.cls} draw` }),
      );
      s.points.forEach((p) => {
        const c = svg("circle", { cx: xs(p.k).toFixed(1), cy: ys(p.bits).toFixed(1), r: 3.5, class: `point ${s.dot}` });
        c.appendChild(svg("title", null, `${s.name}, ${p.k} moves: ${p.label} bits`));
        node.appendChild(c);
      });
      const last = s.points[s.points.length - 1];
      node.appendChild(
        svg("text", { x: xs(16) + 10, y: ys(last.bits) + 4, class: "series-label" }, `${s.name}: ${num(last.label).toFixed(2)}`),
      );
    });

    const v1 = GEN["comb-v1"].rows;
    const v1r = GEN["comb-v1-rhythm"].rows;
    const v2 = GEN["comb-v2"].rows;
    const v2r = GEN["comb-v2-rhythm"].rows;
    const rows = v1.map((row, i) => [row[0], row[1], v1r[i][1], v2[i][1], v2r[i][1]]);
    spaceSlot.replaceChildren(
      node,
      srTable("Ceiling bits by moves", ["Moves", "Protocol 1", "Protocol 1, rhythm on", "Protocol 2", "Protocol 2, rhythm on"], rows),
    );
  }

  // ------------------------------------------------- 3. Monte Carlo cohorts
  const mcSlot = document.getElementById("mc-chart-slot");
  if (mcSlot && GEN["monte-carlo"]) {
    const head = GEN["monte-carlo"].head;
    const iMean = head.indexOf("Mean effective bits");
    const iK = head.indexOf("k");
    const cohorts = GEN["monte-carlo"].rows.map((row) => ({
      label: `${protocolName(row[0])}, ${row[iK]} moves`,
      v2: /^v2\b/.test(row[0]),
      mean: num(row[iMean]),
      meanText: row[iMean],
    }));
    const W = 720;
    const rowH = 38;
    const m = { l: 16, r: 70, t: 48, b: 48 };
    const H = m.t + cohorts.length * rowH + m.b;
    const maxBits = 250;
    const xs = (b) => m.l + (b / maxBits) * (W - m.l - m.r);
    const node = chartRoot(`0 0 ${W} ${H}`, "Mean effective bits for each Monte Carlo cohort", "mc-chart-caption");

    [0, 50, 100, 150, 200, 250].forEach((b) => {
      node.appendChild(svg("line", { x1: xs(b), x2: xs(b), y1: m.t - 6, y2: H - m.b, class: "grid" }));
      node.appendChild(svg("text", { x: xs(b), y: H - m.b + 18, "text-anchor": "middle", class: "axis-label" }, String(b)));
    });
    node.appendChild(svg("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle", class: "axis-title" }, "Mean effective bits"));

    cohorts.forEach((c, i) => {
      const y = m.t + i * rowH;
      node.appendChild(svg("text", { x: m.l, y: y + 11, class: "bar-label" }, c.label));
      const bar = svg("rect", {
        x: m.l,
        y: y + 16,
        width: Math.max(2, xs(c.mean) - m.l).toFixed(1),
        height: 14,
        rx: 4,
        class: `bar grow-x ${c.v2 ? "fill-v2" : "fill-v1"}`,
      });
      bar.appendChild(svg("title", null, `${c.label}: mean ${c.meanText} effective bits`));
      node.appendChild(bar);
      node.appendChild(svg("text", { x: xs(c.mean) + 6, y: y + 27, class: "bar-value" }, c.meanText));
    });

    [
      { bits: 50, text: "50-bit demo floor", row: 0, anchor: "end" },
      { bits: 60, text: "60-bit Enterprise floor", row: 0, anchor: "start" },
      { bits: 78, text: "78-bit High Assurance floor", row: 1, anchor: "start" },
    ].forEach((f) => {
      node.appendChild(svg("line", { x1: xs(f.bits), x2: xs(f.bits), y1: 18 + f.row * 14, y2: H - m.b, class: "floor-line" }));
      const dx = f.anchor === "end" ? -5 : 5;
      node.appendChild(
        svg("text", { x: xs(f.bits) + dx, y: 14 + f.row * 14, "text-anchor": f.anchor, class: "floor-label" }, f.text),
      );
    });

    const rows = GEN["monte-carlo"].rows.map((row) => [protocolName(row[0]), row[iK], row[iMean]]);
    mcSlot.replaceChildren(node, srTable("Mean effective bits per cohort", ["Cohort", "Moves", "Mean effective bits"], rows));
  }

  // ----------------------------------------------------- 4. Lockout schedule
  const lockoutSlot = document.getElementById("lockout-chart-slot");
  const lockoutCaption = document.getElementById("lockout-chart-caption");

  function waitSeconds(text) {
    const t = String(text).trim();
    if (/grace/.test(t)) return 0;
    const value = num(t);
    if (/\bh$/.test(t)) return value * 3600;
    if (/\bmin$/.test(t)) return value * 60;
    return value;
  }

  function renderLockout(col) {
    const spec = GEN["lockout-schedule"];
    if (!lockoutSlot || !spec) return;
    const name = spec.head[col];
    const rows = spec.rows.map((row) => ({ f: row[0], text: row[col], sec: waitSeconds(row[col]) }));
    const maxSec = Math.max(...rows.map((r) => r.sec));
    const W = 720;
    const H = 300;
    const m = { l: 64, r: 16, t: 26, b: 60 };
    const step = (W - m.l - m.r) / rows.length;
    const top = Math.log10(86400);
    const ys = (sec) => (sec <= 0 ? H - m.b - 6 : H - m.b - (Math.log10(Math.max(1, sec)) / top) * (H - m.t - m.b) * 0.92 - 10);
    const node = chartRoot(`0 0 ${W} ${H}`, `Wait after each failed sign-in, ${name}`, "lockout-chart-caption");

    [
      { s: 1, t: "1 s" },
      { s: 60, t: "1 min" },
      { s: 3600, t: "1 h" },
      { s: 86400, t: "24 h" },
    ].forEach((tick) => {
      node.appendChild(svg("line", { x1: m.l, x2: W - m.r, y1: ys(tick.s), y2: ys(tick.s), class: "grid" }));
      node.appendChild(svg("text", { x: m.l - 8, y: ys(tick.s) + 4, "text-anchor": "end", class: "axis-label" }, tick.t));
    });

    rows.forEach((r, i) => {
      const x = m.l + i * step + step * 0.18;
      const w = step * 0.64;
      const y = ys(r.sec);
      const cls = r.sec === 0 ? "fill-ok" : r.sec === maxSec ? "fill-cap" : "fill-v1";
      const bar = svg("rect", { x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: (H - m.b - y).toFixed(1), rx: 4, class: `bar grow-y ${cls}` });
      bar.appendChild(svg("title", null, `Failure ${r.f}: ${r.text}`));
      node.appendChild(bar);
      node.appendChild(svg("text", { x: (x + w / 2).toFixed(1), y: (y - 6).toFixed(1), "text-anchor": "middle", class: "bar-value small" }, r.sec === 0 ? "free" : r.text));
      node.appendChild(svg("text", { x: (x + w / 2).toFixed(1), y: H - m.b + 18, "text-anchor": "middle", class: "axis-label" }, r.f));
    });
    node.appendChild(svg("text", { x: (m.l + W - m.r) / 2, y: H - m.b + 38, "text-anchor": "middle", class: "axis-title" }, "Failure number (log scale for the wait)"));

    const legend = [
      { cls: "fill-ok", t: "Free failure" },
      { cls: "fill-v1", t: "Wait grows" },
      { cls: "fill-cap", t: "Longest wait in this table" },
    ];
    legend.forEach((item, i) => {
      const lx = m.l + i * 190;
      node.appendChild(svg("rect", { x: lx, y: H - 14, width: 12, height: 12, rx: 3, class: item.cls }));
      node.appendChild(svg("text", { x: lx + 18, y: H - 4, class: "axis-label" }, item.t));
    });

    const free = rows.filter((r) => r.sec === 0).length;
    const firstWait = rows.find((r) => r.sec > 0);
    const firstMax = rows.find((r) => r.sec === maxSec);
    if (lockoutCaption) {
      lockoutCaption.textContent =
        `${name}: failures 1 to ${free} are free, failure ${firstWait ? firstWait.f : "-"} waits ${firstWait ? firstWait.text : "-"}, ` +
        `and the wait reaches ${firstMax.text} at failure ${firstMax.f}. Failures 11, 13 to 15 and 17 to 19 are left out, as in the generator table.`;
    }
    lockoutSlot.replaceChildren(
      node,
      srTable(`Wait after each failure, ${name}`, ["Failure number", "Wait"], rows.map((r) => [r.f, r.text])),
    );
  }

  const policyBtns = Array.from(document.querySelectorAll("[data-policy]"));
  policyBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      policyBtns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      renderLockout(Number(btn.getAttribute("data-policy")) || 1);
    });
  });
  renderLockout(1);

  // --------------------------------------------------------------- Search
  const searchInput = document.getElementById("doc-search");
  const searchCount = document.getElementById("search-count");
  const searchClear = document.getElementById("search-clear");
  const searchEmpty = document.getElementById("search-empty");
  const sections = Array.from(document.querySelectorAll(".doc-section"));
  let savedOpen = null;

  function runSearch() {
    if (!searchInput) return;
    const q = searchInput.value.trim().toLowerCase();
    if (q && !savedOpen) savedOpen = new Map(panels.map((p) => [p, p.open]));
    let visible = 0;
    sections.forEach((section) => {
      const title = section.querySelector(".section-title");
      const titleText = title ? title.textContent.toLowerCase() : "";
      let shown = 0;
      section.querySelectorAll("details.doc-panel").forEach((panel) => {
        const matched = !q || titleText.includes(q) || panel.textContent.toLowerCase().includes(q);
        panel.hidden = !matched;
        if (matched) {
          shown += 1;
          if (q) panel.open = true;
        }
      });
      section.hidden = shown === 0;
      visible += shown;
    });
    if (!q && savedOpen) {
      savedOpen.forEach((wasOpen, panel) => {
        panel.open = wasOpen;
      });
      savedOpen = null;
    }
    if (searchCount) searchCount.textContent = q ? `${visible} ${visible === 1 ? "match" : "matches"}` : "";
    if (searchClear) searchClear.hidden = !q;
    if (searchEmpty) searchEmpty.hidden = !q || visible > 0;
  }

  if (searchInput) {
    searchInput.addEventListener("input", runSearch);
    searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        searchInput.value = "";
        runSearch();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const active = document.activeElement;
      const typing = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
      if (typing) return;
      event.preventDefault();
      searchInput.focus();
    });
  }
  if (searchClear && searchInput) {
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      runSearch();
      searchInput.focus();
    });
  }
})();
