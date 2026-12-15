import type { AppLanguage } from "../context/LanguageContext";
import type { DestinationDTO, MacroRegion } from "../types/api";

export const MACRO_REGION_EN: Record<MacroRegion, string> = {
  "Miền Bắc": "Northern Vietnam",
  "Miền Trung": "Central Vietnam",
  "Tây Nguyên": "Central Highlands",
  "Miền Nam": "Southern Vietnam",
};

export const REGION_EN: Record<string, string> = {
  "Miền Bắc": "Northern Vietnam",
  "Tây Bắc": "Northwest",
  "Đông Bắc": "Northeast",
  "Bắc Trung Bộ": "North Central",
  "Miền Trung": "Central Vietnam",
  "Nam Trung Bộ": "South Central Coast",
  "Tây Nguyên": "Central Highlands",
  "Đông Nam Bộ": "Southeast",
  "Đồng bằng sông Cửu Long": "Mekong Delta",
};

export const TAG_EN: Record<string, string> = {
  "biển": "Beach",
  "đảo": "Island",
  "vịnh": "Bay",
  "núi": "Mountain",
  "chill": "Chill",
  "ẩm thực": "Food",
  "cà phê": "Coffee",
  "lãng mạn": "Romantic",
  "thiên nhiên": "Nature",
  "nghỉ dưỡng": "Resort",
  "chụp ảnh": "Photography",
  "mát mẻ": "Cool Climate",
  "hải sản": "Seafood",
  "gia đình": "Family",
  "gần": "Nearby",
  "cuối tuần": "Weekend",
  "tiết kiệm": "Budget",
  "sang trọng": "Luxury",
  "hoàng hôn": "Sunset",
  "vui chơi": "Entertainment",
  "sôi động": "Lively",
  "thành phố": "City",
  "hiện đại": "Modern",
  "văn hóa": "Culture",
  "lịch sử": "History",
  "hoang sơ": "Unspoiled",
  "tâm linh": "Spiritual",
  "sông nước": "River & Delta",
  "khám phá": "Adventure",
  "săn mây": "Cloud Hunting",
  "hẻo lánh": "Off the Beaten Path",
  "trekking": "Trekking",
  "phượt": "Road Trip",
  "rừng": "Forest",
  "thác nước": "Waterfall",
  "hang động": "Caves",
  "lặn biển": "Snorkeling",
  "sinh thái": "Eco-Tourism",
  "du thuyền": "Cruise",
};

interface DestinationEnOverride {
  name?: string;
  description: string;
}

const DESTINATION_EN: Record<string, DestinationEnOverride> = {
  dalat: {
    name: "Da Lat",
    description: "The City of Eternal Spring with cool pine-forested hills, scenic cafes, and vibrant night street food.",
  },
  muine: {
    name: "Phan Thiet - Mui Ne",
    description: "Coastal resort strip just 3 hours from Ho Chi Minh City via expressway, famous for red sand dunes and fresh seafood.",
  },
  vungtau: {
    name: "Vung Tau",
    description: "The closest coastal getaway from Ho Chi Minh City (~2 hours), ideal for short weekend breaks and seaside dining.",
  },
  phuquoc: {
    name: "Phu Quoc Island",
    description: "Vietnam's Pearl Island featuring turquoise beaches, iconic sunsets, island hopping, and upscale beachfront resorts.",
  },
  nhatrang: {
    name: "Nha Trang",
    description: "Lively coastal city with island-studded bays, diverse stays from budget to 5-star, and direct expressway access from HCMC.",
  },
  danang: {
    name: "Da Nang",
    description: "Modern coastal hub with My Khe Beach, Ba Na Hills, Central Vietnamese cuisine, and easy links to Hoi An and Hue.",
  },
  hoian: {
    name: "Hoi An",
    description: "UNESCO Ancient Town glowing with lanterns, slow riverside charm, renowned cuisine, and 45 minutes from Da Nang Airport.",
  },
  hue: {
    name: "Hue",
    description: "Vietnam's former imperial capital of royal citadels, serene tombs, affordable stays, and celebrated royal & street food.",
  },
  quynhon: {
    name: "Quy Nhon",
    description: "Laid-back coastal city with crystal-clear Ky Co water, dramatic coastal cliffs, and budget-friendly local seafood.",
  },
  phuyen: {
    name: "Phu Yen (Tuy Hoa)",
    description: "Unspoiled coast of basalt sea cliffs at Ganh Da Dia, quiet beaches, and famous ocean tuna specialties.",
  },
  condao: {
    name: "Con Dao Islands",
    description: "Serene archipelago pairing pristine coral beaches, coastal rainforest, and deeply moving historical landmarks.",
  },
  cantho: {
    name: "Can Tho",
    description: "Heart of the Mekong Delta known for Cai Rang floating market at dawn, lush fruit orchards, and rich southern cuisine.",
  },
  baoloc: {
    name: "Bao Loc",
    description: "A quieter, closer highland alternative to Da Lat (~4 hours from HCMC), perfect for cloud hunting, tea hills, and calm retreats.",
  },
  buonmathuot: {
    name: "Buon Ma Thuot",
    description: "Vietnam's coffee capital in the Central Highlands, home to thundering waterfalls, gong culture, and great value.",
  },
  tayninh: {
    name: "Tay Ninh",
    description: "Home to Ba Den Mountain's cloud-hunting cable car, Cao Dai Holy See, and famous Trang Bang specialties 2 hours from HCMC.",
  },
  chaudoc: {
    name: "Chau Doc - An Giang",
    description: "Borderland river hub featuring Tra Su Cajuput Forest, Sam Mountain pagodas, and distinctive Mekong flavors.",
  },
  hanoi: {
    name: "Hanoi",
    description: "Thousand-year-old capital blending Old Quarter street life, French-colonial avenues, lakes, and iconic northern cuisine.",
  },
  ninhbinh: {
    name: "Ninh Binh",
    description: "Dramatic limestone karsts rising above emerald rivers and rice paddies at Trang An, Tam Coc, and Hang Mua.",
  },
  halong: {
    name: "Ha Long Bay",
    description: "UNESCO World Heritage seascape of thousands of limestone islets, best experienced on an overnight bay cruise.",
  },
  sapa: {
    name: "Sa Pa",
    description: "Misty Northwest mountain town renowned for terraced rice valleys, Fansipan summit cable car, and crisp alpine air.",
  },
  hagiang: {
    name: "Ha Giang",
    description: "Epic northern frontier of Ma Pi Leng Pass, Dong Van Karst Plateau, winding mountain roads, and ethnic highland markets.",
  },
  mocchau: {
    name: "Moc Chau",
    description: "Lush highland plateau of rolling tea hills, seasonal plum blossoms, waterfalls, and cool misty mornings.",
  },
  catba: {
    name: "Cat Ba Island",
    description: "Lan Ha Bay's largest island combining kayaking through quiet limestone coves, beaches, and national park trails.",
  },
  maichau: {
    name: "Mai Chau - Pu Luong",
    description: "Peaceful valley and nature reserve of bamboo stilt houses, tiered rice terraces, and slow eco-lodge retreats.",
  },
  phongnha: {
    name: "Phong Nha - Quang Binh",
    description: "World-class cave kingdom with Paradise Cave, Phong Nha River caves, jungle ziplines, and turquoise streams.",
  },
  lyson: {
    name: "Ly Son Island",
    description: "Volcanic island off Quang Ngai featuring dramatic lava cliffs, crystal water, garlic terraces, and fresh seafood.",
  },
  hcm: {
    name: "Ho Chi Minh City",
    description: "Vietnam's dynamic southern metropolis packed with rooftop bars, historic landmarks, specialty coffee, and nonstop food.",
  },
  camau: {
    name: "Ca Mau",
    description: "Vietnam's southernmost cape with vast U Minh Ha mangrove forests, river markets, and famous Ca Mau mud crab.",
  },
  bentre: {
    name: "Ben Tre",
    description: "The Land of Coconuts offering tranquil riverside eco-resorts and shady palm canals just 2 hours from HCMC.",
  },
  hotram: {
    name: "Ho Tram - Binh Chau",
    description: "Upscale coastal strip of quiet beaches, beachfront resorts, and natural hot springs ~2.5 hours from HCMC.",
  },
  dongthap: {
    name: "Dong Thap (Sa Dec - Tram Chim)",
    description: "Peaceful Mekong province celebrated for Sa Dec flower village, vast lotus fields, and Tram Chim wetland reserve.",
  },
  namdu: {
    name: "Nam Du Islands",
    description: "Unspoiled southern archipelago with clear snorkeling waters, palm-lined coves, and authentic fishing village life.",
  },
  mangden: {
    name: "Mang Den",
    description: "Hidden pine-forest town in Kon Tum with cool misty weather year-round, waterfalls, and tranquil nature lodges.",
  },
  phuquy: {
    name: "Phu Quy Island",
    description: "Sun-drenched offshore island of emerald bays, volcanic rock cliffs, wind turbines, and super-fresh king crab.",
  },
  vinhhy: {
    name: "Vinh Hy Bay - Ninh Thuan",
    description: "Scenic coastal bay framed by Nui Chua National Park, Hang Rai coral shelves, and one of Vietnam's prettiest coastal drives.",
  },
  culaocham: {
    name: "Cham Islands (Cu Lao Cham)",
    description: "UNESCO biosphere reserve off Hoi An with coral reefs, plastic-free beaches, and laid-back island homestays.",
  },
  caobang: {
    name: "Cao Bang (Ban Gioc Waterfall)",
    description: "Border highland gem home to majestic Ban Gioc Waterfall, Nguom Ngao Cave, and emerald mountain rivers.",
  },
  taxua: {
    name: "Ta Xua",
    description: "Northern Vietnam's premier cloud-hunting ridge featuring the Dinosaur Spine trail and panoramic misty mountain views.",
  },
  mucangchai: {
    name: "Mu Cang Chai",
    description: "Spectacular golden rice terraces carved into steep Yen Bai mountainsides, unforgettable during harvest season.",
  },
  tamdao: {
    name: "Tam Dao",
    description: "Cool mountain town just 1.5 hours from Hanoi with misty viewpoints, stone church, and cozy hillside stays.",
  },
  yty: {
    name: "Y Ty",
    description: "Remote cloud-wrapped highland commune in Lao Cai famous for Ha Nhi earthen houses and pristine mountain ridges.",
  },
  bacha: {
    name: "Bac Ha",
    description: "Vibrant Sunday ethnic market town in Lao Cai known for plum blossom valleys and rich highland cultural heritage.",
  },
  hoangsuphi: {
    name: "Hoang Su Phi",
    description: "Off-the-beaten-path trekking haven in Ha Giang with dramatic ancient rice terraces and quiet mountain lodges.",
  },
  binhlieu: {
    name: "Binh Lieu",
    description: "Scenic Quang Ninh borderland known for grassy mountain spines, border milestones, and white reed hills in autumn.",
  },
  coto: {
    name: "Co To Island",
    description: "Peaceful northern island featuring long sandy beaches, coastal rock formations, and a historic hilltop lighthouse.",
  },
  quanlan: {
    name: "Quan Lan - Minh Chau Island",
    description: "Quiet island in Bai Tu Long Bay boasting powdery white sand at Minh Chau Beach and unhurried island charm.",
  },
  babe: {
    name: "Ba Be Lake",
    description: "Vietnam's largest natural mountain lake surrounded by karst cliffs, jungle caves, and Tay lakeside stilt villages.",
  },
  nahang: {
    name: "Na Hang - Lam Binh",
    description: "Hidden emerald reservoir in Tuyen Quang dotted with 99 limestone peaks, misty waterfalls, and boat excursions.",
  },
  huulien: {
    name: "Huu Lien - Dong Lam Steppe",
    description: "Lush green steppe and karst valley in Lang Son ~2.5 hours from Hanoi, ideal for camping, kayaking, and stilt homestays.",
  },
  dienbien: {
    name: "Dien Bien - A Pa Chai",
    description: "Historic valley paired with the westernmost tri-border landmark of Vietnam for adventurous overland travelers.",
  },
  binhhung: {
    name: "Binh Hung - Binh Ba Islands",
    description: "Crystal-clear rocky coves in Cam Ranh famous for turquoise waters and fresh lobster farmed right on the bay.",
  },
  diepson: {
    name: "Diep Son Island - Mui Doi",
    description: "Unique sandbar walk across the sea at low tide in Van Phong Bay, near Vietnam's easternmost sunrise point.",
  },
  langco: {
    name: "Lang Co Bay - Bach Ma",
    description: "Sweeping white-sand lagoon at the foot of Hai Van Pass, easily combined with cool waterfalls in Bach Ma National Park.",
  },
  conco: {
    name: "Con Co Island",
    description: "Small volcanic island off Quang Tri with untouched primeval forest, coral reefs, and quiet coastal trails.",
  },
  thiencam: {
    name: "Thien Cam Beach - Ke Go Lake",
    description: "Gentle crescent beach in Ha Tinh with calm waters, affordable seafood, and peaceful lakeside nature nearby.",
  },
  pumat: {
    name: "Pu Mat National Park",
    description: "Untamed western Nghe An rainforest with Khe Kem Waterfall, Giang River boat trips, and Thai ethnic hospitality.",
  },
  tanang: {
    name: "Ta Nang - Phan Dung",
    description: "Vietnam's most famous highland-to-coast trekking route crossing rolling pine hills and sunlit grass ridges.",
  },
  tadung: {
    name: "Ta Dung Lake",
    description: "Known as the 'Ha Long Bay of the Central Highlands' with over 40 green islets scattered across a misty highland lake.",
  },
  pleiku: {
    name: "Pleiku - Gia Lai",
    description: "Volcanic highlands of Chu Dang Ya crater, Bien Ho Lake, century-old pine roads, and the majestic K50 Waterfall.",
  },
  cattien: {
    name: "Cat Tien National Park",
    description: "Lowland tropical rainforest 3.5 hours from HCMC offering wildlife night safaris, giant tung trees, and Crocodile Lake.",
  },
  cangio: {
    name: "Thanh An Island - Can Gio",
    description: "Rustic mangrove biosphere and peaceful car-free islet just a short ferry ride from Ho Chi Minh City.",
  },
  hatien: {
    name: "Ha Tien - Pirate Islands",
    description: "Coastal border town in Kien Giang with limestone caves, quiet beaches, and rustic offshore Pirate Islands.",
  },
  honson: {
    name: "Hon Son Island",
    description: "Lush palm-covered island in Kien Giang with clear coves, scenic coastal loop road, and Ma Thien Lanh peak hike.",
  },
  tanlap: {
    name: "Tan Lap Floating Village",
    description: "Peaceful flooded cajuput forest in Long An featuring a 5km elevated walkway and sampan rides through lotus canals.",
  },
  travinh: {
    name: "Tra Vinh",
    description: "Leafy Mekong town celebrated for ancient Khmer pagodas, serene Ba Om Pond, and distinctive Bun Nuoc Leo.",
  },
};

export function localizeMacroRegion(macro: MacroRegion, lang: AppLanguage): string {
  return lang === "en" ? MACRO_REGION_EN[macro] ?? macro : macro;
}

export function localizeRegion(region: string, lang: AppLanguage): string {
  return lang === "en" ? REGION_EN[region] ?? region : region;
}

export function localizeTag(tag: string, lang: AppLanguage): string {
  if (lang !== "en") return tag;
  return TAG_EN[tag.toLowerCase()] ?? tag;
}

export function localizeDestination(dest: DestinationDTO, lang: AppLanguage): DestinationDTO {
  if (lang !== "en") return dest;
  const ov = DESTINATION_EN[dest.id];
  return {
    ...dest,
    name: ov?.name ?? dest.name,
    region: localizeRegion(dest.region, "en"),
    description: ov?.description ?? dest.description,
  };
}
