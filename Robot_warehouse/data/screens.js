// Screenshots taken in Robot Structural Analysis Professional 2025 (warehouse v5 models: both pass).
// Each entry becomes an Evidence tab: {tab, src, caption}.
window.ROBOT_SCREENS = [
  { tab: 'Original', src: 'figures/v5_original_model_3d.jpg',
    caption: 'original UltraZED™2 model in Robot, coloured by section, with the two extra UltraZED™2 305230 gable posts on each gable.' },
  { tab: 'Optimised', src: 'figures/v5_optimised_model_3d.jpg',
    caption: 'Optimised_UltraZED™2 model: the same warehouse, with the 90 side rails as Optimised_UltraZED™2 170160.' },
  { tab: 'All members', src: 'figures/v5_all_members.jpg',
    caption: 'Robot member verification of all members (ULS 6 to 21, SLS 22 to 29), sorted by ratio, highest first: every member is OK in both models, the highest ratio is 0.97.' },
  { tab: 'Rail 167 ULS', src: 'figures/v5_rail167_uls.jpg',
    caption: 'Rail 167, the most utilised rail in both models: section check 0.43 and 0.44 (< 1.00), "Section OK". Robot treats both sections as Class 1 and does not analyse lateral or member buckling.' },
  { tab: 'Rail 167 L/200', src: 'figures/v5_rail167_deflection.jpg',
    caption: 'Rail 167 with the cladding restraint: sideways 0.4 and 0.3 mm, major-axis 21.1 and 21.4 mm, all within L/200 = 25 mm (verified).' },
  { tab: 'Gable post', src: 'figures/v5_gable161_deflection.jpg',
    caption: 'Centre gable post 161 (UltraZED™2 305230) with the extra posts beside it: 26.3 mm in wind against L/200 = 42.5 mm, "Section OK" in both models.' }
];
