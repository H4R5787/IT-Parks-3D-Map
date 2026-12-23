import type { OsmParkDataset } from '../../types/osmPark';

export interface ParkOsmStats {
  buildings: number;
  named: number;
  roads: number;
  walkways: number;
  greens: number;
}

export interface LazyParkEntry {
  stats: ParkOsmStats;
  load: () => Promise<OsmParkDataset>;
}

export const LAZY_OSM_PARKS: Record<string, LazyParkEntry> = {
  'embassy-techvillage-blr': {
    stats: { buildings: 365, named: 22, roads: 210, walkways: 64, greens: 25 },
    load: () => import('./embassy-techvillage.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'embassy-golflinks-blr': {
    stats: { buildings: 181, named: 22, roads: 123, walkways: 21, greens: 17 },
    load: () => import('./embassy-golflinks.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'bagmane-tech-park-blr': {
    stats: { buildings: 626, named: 9, roads: 181, walkways: 11, greens: 7 },
    load: () => import('./bagmane-tech-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'prestige-tech-park-blr': {
    stats: { buildings: 208, named: 21, roads: 144, walkways: 22, greens: 37 },
    load: () => import('./prestige-tech-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'rmz-ecoworld-blr': {
    stats: { buildings: 617, named: 22, roads: 245, walkways: 72, greens: 30 },
    load: () => import('./rmz-ecoworld.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'cessna-business-park-blr': {
    stats: { buildings: 144, named: 22, roads: 203, walkways: 32, greens: 15 },
    load: () => import('./cessna-business-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'global-village-blr': {
    stats: { buildings: 291, named: 22, roads: 186, walkways: 102, greens: 14 },
    load: () => import('./global-village.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-cyber-city-hyd': {
    stats: { buildings: 94, named: 22, roads: 71, walkways: 68, greens: 10 },
    load: () => import('./dlf-cyber-city-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'waverock-hyd': {
    stats: { buildings: 329, named: 22, roads: 171, walkways: 14, greens: 9 },
    load: () => import('./waverock-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'magarpatta-pune': {
    stats: { buildings: 233, named: 22, roads: 179, walkways: 97, greens: 111 },
    load: () => import('./magarpatta-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'eon-free-zone-pune': {
    stats: { buildings: 1407, named: 6, roads: 232, walkways: 0, greens: 1 },
    load: () => import('./eon-free-zone-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mindspace-airoli': {
    stats: { buildings: 562, named: 22, roads: 118, walkways: 35, greens: 3 },
    load: () => import('./mindspace-airoli.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'nesco-mumbai': {
    stats: { buildings: 80, named: 15, roads: 173, walkways: 2, greens: 5 },
    load: () => import('./nesco-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tidel-park-chennai': {
    stats: { buildings: 143, named: 10, roads: 155, walkways: 21, greens: 5 },
    load: () => import('./tidel-park-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-ramapuram-chennai': {
    stats: { buildings: 107, named: 6, roads: 142, walkways: 0, greens: 5 },
    load: () => import('./dlf-ramapuram-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-cyber-city-ggn': {
    stats: { buildings: 384, named: 20, roads: 239, walkways: 76, greens: 33 },
    load: () => import('./dlf-cyber-city-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'advant-navis-noida': {
    stats: { buildings: 44, named: 5, roads: 137, walkways: 21, greens: 3 },
    load: () => import('./advant-navis-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'hcl-it-city-lucknow': {
    stats: { buildings: 5, named: 5, roads: 50, walkways: 0, greens: 0 },
    load: () => import('./hcl-it-city-lucknow.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-it-park-kolkata': {
    stats: { buildings: 581, named: 15, roads: 154, walkways: 11, greens: 10 },
    load: () => import('./dlf-it-park-kolkata.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'technopark-tvm': {
    stats: { buildings: 270, named: 19, roads: 169, walkways: 6, greens: 6 },
    load: () => import('./technopark-tvm.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infopark-kochi': {
    stats: { buildings: 227, named: 21, roads: 135, walkways: 1, greens: 9 },
    load: () => import('./infopark-kochi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'gift-city-gujarat': {
    stats: { buildings: 20, named: 6, roads: 109, walkways: 24, greens: 19 },
    load: () => import('./gift-city-gujarat.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'rgctp-chandigarh': {
    stats: { buildings: 2, named: 1, roads: 79, walkways: 21, greens: 3 },
    load: () => import('./rgctp-chandigarh.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infocity-bhubaneswar': {
    stats: { buildings: 1043, named: 1, roads: 200, walkways: 1, greens: 0 },
    load: () => import('./infocity-bhubaneswar.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'crystal-it-park-indore': {
    stats: { buildings: 363, named: 2, roads: 80, walkways: 2, greens: 8 },
    load: () => import('./crystal-it-park-indore.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mahindra-world-city-jaipur': {
    stats: { buildings: 0, named: 0, roads: 60, walkways: 0, greens: 0 },
    load: () => import('./mahindra-world-city-jaipur.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'millennium-tower-vizag': {
    stats: { buildings: 44, named: 16, roads: 111, walkways: 15, greens: 19 },
    load: () => import('./millennium-tower-vizag.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-mysuru': {
    stats: { buildings: 74, named: 5, roads: 98, walkways: 40, greens: 19 },
    load: () => import('./infosys-mysuru.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'divyasree-orion-hyd': {
    stats: { buildings: 173, named: 7, roads: 164, walkways: 8, greens: 16 },
    load: () => import('./divyasree-orion-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'gar-infobahn-hyd': {
    stats: { buildings: 73, named: 2, roads: 33, walkways: 1, greens: 2 },
    load: () => import('./gar-infobahn-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-synergy-park-hyd': {
    stats: { buildings: 70, named: 13, roads: 122, walkways: 60, greens: 12 },
    load: () => import('./tcs-synergy-park-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-pocharam-hyd': {
    stats: { buildings: 73, named: 3, roads: 164, walkways: 35, greens: 2 },
    load: () => import('./infosys-pocharam-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mindspace-malad-mumbai': {
    stats: { buildings: 145, named: 12, roads: 201, walkways: 0, greens: 8 },
    load: () => import('./mindspace-malad-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'hiranandani-powai-mumbai': {
    stats: { buildings: 104, named: 22, roads: 238, walkways: 4, greens: 4 },
    load: () => import('./hiranandani-powai-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mbp-mahape-navi-mumbai': {
    stats: { buildings: 260, named: 0, roads: 138, walkways: 0, greens: 1 },
    load: () => import('./mbp-mahape-navi-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'panchshil-yerawada-pune': {
    stats: { buildings: 160, named: 12, roads: 175, walkways: 5, greens: 39 },
    load: () => import('./panchshil-yerawada-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mihan-sez-nagpur': {
    stats: { buildings: 0, named: 0, roads: 23, walkways: 0, greens: 0 },
    load: () => import('./mihan-sez-nagpur.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'olympia-tech-park-chennai': {
    stats: { buildings: 266, named: 22, roads: 122, walkways: 7, greens: 2 },
    load: () => import('./olympia-tech-park-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'rmz-millenia-chennai': {
    stats: { buildings: 541, named: 4, roads: 178, walkways: 5, greens: 4 },
    load: () => import('./rmz-millenia-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'elcot-sholinganallur-chennai': {
    stats: { buildings: 381, named: 13, roads: 199, walkways: 12, greens: 19 },
    load: () => import('./elcot-sholinganallur-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tidel-park-coimbatore': {
    stats: { buildings: 26, named: 6, roads: 80, walkways: 0, greens: 0 },
    load: () => import('./tidel-park-coimbatore.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'candor-sec48-ggn': {
    stats: { buildings: 97, named: 1, roads: 126, walkways: 2, greens: 3 },
    load: () => import('./candor-sec48-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'unitech-cyber-park-ggn': {
    stats: { buildings: 753, named: 4, roads: 212, walkways: 6, greens: 2 },
    load: () => import('./unitech-cyber-park-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'candor-sec62-noida': {
    stats: { buildings: 56, named: 13, roads: 96, walkways: 1, greens: 8 },
    load: () => import('./candor-sec62-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'logix-cyber-park-noida': {
    stats: { buildings: 572, named: 0, roads: 195, walkways: 6, greens: 8 },
    load: () => import('./logix-cyber-park-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'salt-lake-sector-v-kolkata': {
    stats: { buildings: 223, named: 22, roads: 191, walkways: 0, greens: 22 },
    load: () => import('./salt-lake-sector-v-kolkata.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'tcs-gitanjali-kolkata': {
    stats: { buildings: 100, named: 7, roads: 121, walkways: 1, greens: 20 },
    load: () => import('./tcs-gitanjali-kolkata.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'cyberpark-kozhikode': {
    stats: { buildings: 35, named: 8, roads: 70, walkways: 1, greens: 2 },
    load: () => import('./cyberpark-kozhikode.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infocity-gandhinagar': {
    stats: { buildings: 85, named: 8, roads: 88, walkways: 18, greens: 9 },
    load: () => import('./infocity-gandhinagar.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'super-corridor-indore': {
    stats: { buildings: 20, named: 0, roads: 48, walkways: 0, greens: 1 },
    load: () => import('./super-corridor-indore.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'epip-sitapura-jaipur': {
    stats: { buildings: 31, named: 0, roads: 137, walkways: 0, greens: 0 },
    load: () => import('./epip-sitapura-jaipur.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'medha-it-tower-vijayawada': {
    stats: { buildings: 286, named: 0, roads: 33, walkways: 4, greens: 8 },
    load: () => import('./medha-it-tower-vijayawada.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'quarkcity-mohali': {
    stats: { buildings: 485, named: 1, roads: 111, walkways: 0, greens: 6 },
    load: () => import('./quarkcity-mohali.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'it-park-dehradun': {
    stats: { buildings: 0, named: 0, roads: 88, walkways: 0, greens: 0 },
    load: () => import('./it-park-dehradun.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'verna-it-park-goa': {
    stats: { buildings: 48, named: 1, roads: 81, walkways: 2, greens: 7 },
    load: () => import('./verna-it-park-goa.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'raheja-mindspace-pocharam-hyd': {
    stats: { buildings: 0, named: 0, roads: 132, walkways: 0, greens: 0 },
    load: () => import('./raheja-mindspace-pocharam-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'phoenix-centaurus-hyd': {
    stats: { buildings: 45, named: 11, roads: 143, walkways: 20, greens: 13 },
    load: () => import('./phoenix-centaurus-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'meenakshi-tech-park-hyd': {
    stats: { buildings: 329, named: 9, roads: 242, walkways: 1, greens: 5 },
    load: () => import('./meenakshi-tech-park-hyd.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'wtc-kharadi-pune': {
    stats: { buildings: 147, named: 15, roads: 196, walkways: 1, greens: 6 },
    load: () => import('./wtc-kharadi-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'giga-space-pune': {
    stats: { buildings: 323, named: 9, roads: 273, walkways: 4, greens: 1 },
    load: () => import('./giga-space-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'cerebrum-it-park-pune': {
    stats: { buildings: 168, named: 4, roads: 110, walkways: 0, greens: 7 },
    load: () => import('./cerebrum-it-park-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'commerzone-yerawada-pune': {
    stats: { buildings: 89, named: 8, roads: 90, walkways: 2, greens: 2 },
    load: () => import('./commerzone-yerawada-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'panchshil-balewadi-pune': {
    stats: { buildings: 598, named: 22, roads: 241, walkways: 3, greens: 2 },
    load: () => import('./panchshil-balewadi-pune.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'rupa-renaissance-navi-mumbai': {
    stats: { buildings: 511, named: 1, roads: 128, walkways: 30, greens: 5 },
    load: () => import('./rupa-renaissance-navi-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'gcorp-tech-park-thane': {
    stats: { buildings: 94, named: 4, roads: 82, walkways: 0, greens: 1 },
    load: () => import('./gcorp-tech-park-thane.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'ashar-it-park-thane': {
    stats: { buildings: 174, named: 6, roads: 100, walkways: 0, greens: 3 },
    load: () => import('./ashar-it-park-thane.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'bkc-mumbai': {
    stats: { buildings: 108, named: 15, roads: 273, walkways: 26, greens: 14 },
    load: () => import('./bkc-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'peninsula-corporate-mumbai': {
    stats: { buildings: 171, named: 17, roads: 275, walkways: 26, greens: 10 },
    load: () => import('./peninsula-corporate-mumbai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-tech-park-noida': {
    stats: { buildings: 653, named: 0, roads: 247, walkways: 1, greens: 17 },
    load: () => import('./dlf-tech-park-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'embassy-oxygen-noida': {
    stats: { buildings: 12, named: 0, roads: 44, walkways: 0, greens: 0 },
    load: () => import('./embassy-oxygen-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'candor-sec135-noida': {
    stats: { buildings: 15, named: 0, roads: 72, walkways: 0, greens: 0 },
    load: () => import('./candor-sec135-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'wtc-greater-noida': {
    stats: { buildings: 479, named: 5, roads: 191, walkways: 0, greens: 6 },
    load: () => import('./wtc-greater-noida.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'two-horizon-center-ggn': {
    stats: { buildings: 143, named: 9, roads: 257, walkways: 14, greens: 14 },
    load: () => import('./two-horizon-center-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'dlf-downtown-ggn': {
    stats: { buildings: 240, named: 9, roads: 208, walkways: 19, greens: 3 },
    load: () => import('./dlf-downtown-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'candor-sec21-ggn': {
    stats: { buildings: 1042, named: 2, roads: 176, walkways: 1, greens: 2 },
    load: () => import('./candor-sec21-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'spaze-itech-park-ggn': {
    stats: { buildings: 306, named: 5, roads: 197, walkways: 1, greens: 7 },
    load: () => import('./spaze-itech-park-ggn.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'hsiidc-it-park-panchkula': {
    stats: { buildings: 25, named: 7, roads: 102, walkways: 0, greens: 0 },
    load: () => import('./hsiidc-it-park-panchkula.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'nehru-place-delhi': {
    stats: { buildings: 526, named: 22, roads: 229, walkways: 157, greens: 19 },
    load: () => import('./nehru-place-delhi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'okhla-cyber-park-delhi': {
    stats: { buildings: 68, named: 5, roads: 119, walkways: 71, greens: 4 },
    load: () => import('./okhla-cyber-park-delhi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'mohan-coop-delhi': {
    stats: { buildings: 197, named: 4, roads: 132, walkways: 0, greens: 1 },
    load: () => import('./mohan-coop-delhi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'ambattur-it-park-chennai': {
    stats: { buildings: 203, named: 7, roads: 103, walkways: 0, greens: 2 },
    load: () => import('./ambattur-it-park-chennai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'elcot-madurai': {
    stats: { buildings: 138, named: 0, roads: 81, walkways: 0, greens: 0 },
    load: () => import('./elcot-madurai.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'elcot-trichy': {
    stats: { buildings: 1, named: 1, roads: 83, walkways: 0, greens: 2 },
    load: () => import('./elcot-trichy.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-mangaluru': {
    stats: { buildings: 1, named: 0, roads: 30, walkways: 0, greens: 1 },
    load: () => import('./infosys-mangaluru.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'aryabhatta-tech-park-hubballi': {
    stats: { buildings: 32, named: 22, roads: 158, walkways: 13, greens: 3 },
    load: () => import('./aryabhatta-tech-park-hubballi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'pinnacle-ahmedabad': {
    stats: { buildings: 762, named: 5, roads: 140, walkways: 1, greens: 26 },
    load: () => import('./pinnacle-ahmedabad.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'lt-knowledge-city-vadodara': {
    stats: { buildings: 129, named: 20, roads: 105, walkways: 0, greens: 22 },
    load: () => import('./lt-knowledge-city-vadodara.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'candor-new-town-kolkata': {
    stats: { buildings: 114, named: 6, roads: 135, walkways: 0, greens: 4 },
    load: () => import('./candor-new-town-kolkata.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infovalley-bhubaneswar': {
    stats: { buildings: 0, named: 0, roads: 30, walkways: 0, greens: 0 },
    load: () => import('./infovalley-bhubaneswar.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'it-park-bhopal': {
    stats: { buildings: 405, named: 0, roads: 86, walkways: 0, greens: 0 },
    load: () => import('./it-park-bhopal.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'infosys-it-city-mohali': {
    stats: { buildings: 0, named: 0, roads: 51, walkways: 21, greens: 6 },
    load: () => import('./infosys-it-city-mohali.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'stpi-patna': {
    stats: { buildings: 227, named: 9, roads: 193, walkways: 8, greens: 3 },
    load: () => import('./stpi-patna.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'stpi-ranchi': {
    stats: { buildings: 3, named: 1, roads: 65, walkways: 0, greens: 2 },
    load: () => import('./stpi-ranchi.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
  'naya-raipur-it-park': {
    stats: { buildings: 2, named: 0, roads: 42, walkways: 15, greens: 6 },
    load: () => import('./naya-raipur-it-park.json').then((mod) => mod.default as unknown as OsmParkDataset),
  },
};
