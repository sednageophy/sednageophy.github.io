An M5.7 earthquake struck the Amakusa-Ashikita region of Kumamoto, Japan, at 02:22 on November 19, 2026 (Japan time). It occurred in the southwestern part of the area that has been active since the Kumamoto earthquake of July 28 (M7.1). I relocated the earthquakes of that day with HypoDD to find the orientation of the fault that slipped.

## Relocated hypocenters

![Top left: JMA hypocenters. Top right: hypocenters relocated with HypoDD. Bottom: cross-sections of the relocated hypocenters. The star is the M5.7. The origin is the epicenter of the M5.7 (in the sections, the point directly above it). Only the 842 well-constrained events are shown](relocation-en.png "大")

The aftershocks extend about 4 km from WNW to ESE on both sides of the M5.7, at depths of 6–11 km. A plane fitted to the 842 hypocenters has a strike of about 106° and a dip of about 87°, so it is nearly vertical.

The JMA CMT solution has two nodal planes.

- Strike 16°, dip 78°, rake 177° (right-lateral)
- Strike 107°, dip 87°, rake 12° (left-lateral)

The aftershock distribution nearly matches the second plane. The M5.7 was probably a left-lateral earthquake on a fault striking WNW–ESE.

## Relation to the July earthquake

In the JMA CMT solution, the M7.1 of July 28 was right-lateral with a strike of 211° and a dip of 78°, a NE–SW orientation along the Hinagu fault zone. The fault of the M5.7 crosses it at about 75°, with the opposite sense of slip. This fits well with a pair of conjugate faults, where right-lateral and left-lateral slip occur together under the same stress field.

At a press conference in December, the chair of the Earthquake Research Committee also said that the earthquakes since November 19 spread east–west and may have occurred on an unknown fault different from that of the July earthquake ([news report, in Japanese](https://www.nikkei.com/article/DGXZQOUD100F90Q6A211C2000000/)).

## Conditions and limits

- The period is the single day of November 19. Of the 1247 events within 130.1–131.1°E and 32.0–33.0°N, 1189 were relocated.
- Initial hypocenters and picks are from the JMA unified catalog (preliminary). Waveform correlation was not used.
- I used a modified version of HypoDD 1.3. The residual-based weights were fixed partway through, and the mean of the last 20 iterations was taken as the location. The velocity model is JMA2001 with Vp/Vs = 1.72.
- Only the relative positions of the hypocenters are meaningful. The absolute position depends on the initial JMA hypocenters.
- The figure and the plane fit use the 842 events that moved by no more than 300 m, both horizontally and in depth, when the problem was solved again from starting points shifted by about 1 km. The M5.7 itself is slightly over this limit, with a depth difference of about 350 m.
- Events shallower than 6 km are not well constrained.
- The eastern aftershocks also spread north–south. A single plane is an averaged approximation.

## Data and references

- Hypocenters and picks: JMA unified catalog, processed by JMA and MEXT using data from NIED, universities, and other institutions. The picks were obtained through NIED Hi-net
- Focal mechanisms: [JMA CMT solution (November 19, 02:22)](https://www.data.jma.go.jp/eqev/data/mech/cmt/fig/cmt20261119022223.html)
- Waldhauser, F., Ellsworth, W. L. (2000) A double-difference earthquake location algorithm. Bulletin of the Seismological Society of America, 90, 1353–1368. [doi:10.1785/0120000006](https://doi.org/10.1785/0120000006)

The whole sequence from July to September can be seen in [Relocated aftershocks of the 2026 Kumamoto earthquake](../kumamoto-relocation-2026/).
