# ADR-0004: Keep places fixed while the view changes

**Accepted for the v1.1.0 prototype · Prof Ash · 2026-12-20**

A free orbit through 24 overlapping landmarks makes an interesting puzzle but a poor map for repeated visits. We chose four stable rooms of six over a moving camera or a randomized board. A character can turn, but never trades places with a neighbor. Shared room interiors allow users to transfer a familiar layout between worlds. The entry courtyard and costume accents distinguish worlds; the world selector remains visible indoors.

The [method of loci review](https://doi.org/10.1177/1747021821993457) motivates spatial cues, not a claim about this interface. The study round pairs neighboring moves into vivid scenes. The exact list remains authoritative. The recall round hides the list and resets the viewpoint and selections. Room switches do not record moves or reset the ten-second clock. No tutorial route is saved or prescribed.

The [orthographic camera](https://threejs.org/docs/#api/en/cameras/OrthographicCamera) keeps projected sizes stable. Named HTML buttons handle touch and keyboard use even when the renderer cannot start. Static portraits use the original models in their front pose. The trade-off is less freedom of movement and potentially more similar user choices. Verify the mapping, grouping, disabled motion and recall independently of browser rendering. A separate human trial is needed before claiming any improvement in retention.
