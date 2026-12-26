On the night of December 18, 2026 (Japan time), an Mw 7.1 earthquake struck off eastern Hokkaido. This page collects the analyses I posted on X that day and the next, together with the conditions of each calculation.

## Overview of the earthquake

The earthquake occurred at 21:54 on December 18, 2026 (Japan time), within the Pacific plate. The maximum intensity was 5 upper on the JMA scale, in Betsukai, Hokkaido, and intensities from 5 lower to 1 were observed from Hokkaido to the Chubu region ([Earthquake Research Committee, in Japanese](https://www.static.jishin.go.jp/resource/monthly/2026/20261218_off_hokkaido_1.pdf)).

- Magnitude: JMA magnitude 7.4 (preliminary), Mw 7.1
- Depth: 52 km from JMA (preliminary) and 80 km from the USGS. The centroid depth of the JMA CMT solution is about 65 km
- Focal mechanism: tension axis in the north–south direction (JMA CMT solution)
- Tsunami: slight sea-level changes were expected, with no risk of damage
- Off the Coast of Hokkaido and Sanriku Subsequent Earthquake Advisory: issued by JMA at 00:15 on December 19. The call for special caution ended at 22:00 on December 25
- Later activity: no earthquake with an intensity of 1 or more was observed around the source up to 16:00 on December 25

The 1994 Hokkaido Toho-oki earthquake (M8.2) struck this area on October 4, 1994. Like this earthquake, it occurred within the subducted plate.

## How long did the rupture last?

Using teleseismic broadband waveforms collected from NSF NGF, I estimated apparent moment rate functions (AMRFs) for P and SH waves.

![AMRFs from P waves (blue, left) and SH waves (orange, right). Each trace is one station, ordered by azimuth. The top panels show the median over all stations](amrf.jpg "大")

Both the 42 P-wave stations and the 38 SH-wave stations show a single main pulse. In the median, it ends after about 15 seconds.

![Top: fit (VR), amplitude ratio, and best time shift for waveforms made from the median P-wave AMRF, plotted against station azimuth. Bottom: observed waveforms (black) and waveforms made from the median P-wave AMRF (blue). Dashed lines use the AMRF of that station alone. The first VR value uses the median AMRF, the second the station's own](fit.jpg "大")

A single average AMRF roughly explains the waveforms at many stations.

## How deep was it?

After the P wave come pP and sP, which are reflected at the ground or sea surface above the source. Their delay is set by the source depth. I computed waveforms for a range of depths and durations and looked for the combination that best matches the observations.

![Darker means a better fit. The red dot is the best combination and the red outline its 95% range. The left dotted line is the top of the slab below the epicenter (45 km), and the right one is the USGS depth](depth-grid.jpg)

The best fit is at a depth of 80 km and a duration of 14 seconds (mean correlation 0.74).

![Observed (black) and computed waveforms. Red, left: 80 km depth. Blue, right: the best case at 40 km depth](depth-waves.jpg)

At a depth of 40 km, the pP and sP times do not match and the correlation drops to 0.29.

## Effect on the plate interface

I estimated whether this earthquake brought the overlying plate interface closer to slip, using the static Coulomb stress change (ΔCFF).

Following this earthquake, an Off the Coast of Hokkaido and Sanriku Subsequent Earthquake Advisory was issued. The likelihood of great intraslab earthquakes is rated high in this region, but I did not consider them in this analysis because it is difficult to define the fault planes that receive the stress.

$$\Delta\mathrm{CFF} = \Delta\tau + \mu'\,\Delta\sigma_n$$

Here $\Delta\tau$ is the change in shear stress in the slip direction, $\Delta\sigma_n$ is the change in normal stress (positive when it unclamps the fault), and $\mu'$ is the effective friction coefficient. Positive values promote slip.

![ΔCFF on the plate interface (effective friction coefficient 0.4). Red promotes slip and blue inhibits it. The star is the epicenter and the purple line is the source fault](dcff-plane-a.png)

ΔCFF on the interface directly above the source fault reached about 300 kPa. Slip on the plate interface may have been slightly encouraged.

![Changes in shear stress (left) and normal stress (right). The color range is ±50 kPa, narrower than in the figure above](dcff-components.png)

### If the other nodal plane slipped

I also computed the case of the low-angle plane, which is perpendicular to the trench.

![ΔCFF if the low-angle nodal plane slipped (effective friction coefficient 0.4). The green outline is the source fault](dcff-plane-b.png)

![Maximum ΔCFF for different effective friction coefficients](friction-en.png)

With either plane, ΔCFF is positive directly above the source. It is slightly smaller for the low-angle plane.

### How far can this be trusted?

The calculation simplifies the slip distribution, the underground structure, the friction law, and more, so please treat it only as a rough guide. Stress changed clearly only in a fairly small area, but slip on the plate interface there may have been slightly encouraged.

## Conditions of the calculations

- AMRF: displacement records from EarthScope broadband stations at epicentral distances of 30–90°, 0.01–0.2 Hz. Green's functions are Syngine PREM (point source, 80 km depth) and the mechanism is the USGS W-phase solution. I used a non-negative deconvolution and kept stations with VR ≥ 0.5 and S/N ≥ 5.
- Depth: vertical P-wave displacement, 0.02–0.5 Hz, from 5 s before to 50 s after P. The source side includes the water layer and crust of CRUST1.0. The slab top is from Iwasaki et al. (2015).
- ΔCFF: the slip distribution is the USGS finite fault model v2 (us7000u727). The medium is a horizontally layered elastic half-space based on PREM, computed with PSGRN/PSCMP. The plate interface is the top of Slab2, and the slip direction is the convergence between the Pacific and North American plates.

## Data and references

- Overview of the earthquake (in Japanese): JMA press releases ([00:00, December 19](https://www.jma.go.jp/jma/press/2612/19a/202612190000.html), [00:45](https://www.jma.go.jp/jma/press/2612/19b/nceq01.pdf)), the [Earthquake Research Committee evaluation](https://www.static.jishin.go.jp/resource/monthly/2026/20261218_off_hokkaido_1.pdf), and [Nikkei](https://www.nikkei.com/article/DGXZQOUD233C00T21C26A2000000/) (end of the call for caution and later activity)
- Waveforms and Green's functions: EarthScope Consortium. Krischer et al. (2017) [doi:10.1785/0220160210](https://doi.org/10.1785/0220160210)
- Source and slip distribution: U.S. Geological Survey (USGS), [us7000u727](https://earthquake.usgs.gov/earthquakes/eventpage/us7000u727)
- PREM: Dziewonski & Anderson (1981) [doi:10.1016/0031-9201(81)90046-7](https://doi.org/10.1016/0031-9201%2881%2990046-7)
- Slab2: Hayes et al. (2018) [doi:10.1126/science.aat4723](https://doi.org/10.1126/science.aat4723)
- PSGRN/PSCMP: Wang et al. (2006) [doi:10.1016/j.cageo.2005.08.006](https://doi.org/10.1016/j.cageo.2005.08.006)
- Coastlines: Natural Earth
- Posts on X (in Japanese): [AMRF](https://x.com/kmn_terr/status/2133935176556351829), [depth](https://x.com/kmn_terr/status/2133957544796426283), [ΔCFF](https://x.com/kmn_terr/status/2134220180838641914)
