// The cars approved for the starter pack, by CarStats key: well-known ones, and ones near the top or bottom for each stat.
import type { BattleStatKey } from "./battle-stats";

export type StarterSlot = "icon" | BattleStatKey;

export const STARTER_CARS: Record<StarterSlot, readonly string[]> = {
  icon: [
    "volkswagen|beetle|1970|", "morris|miniminor|1960|", "mini|classicmini|1980|", "fiat|500|1970|",
    "citroen|2cv|1980|", "citroen|ds|1970|", "mazda|mx5miata|1992|", "renault|4|1980|", "renault|twingo|1995|",
    "peugeot|205|1993|", "volvo|240|1990|", "volkswagen|golfmk1|1978|", "volkswagen|type2|1975|",
    "suzuki|jimny|2020|", "nissan|pao|1990|",
  ],
  powerHp: [
    "mercedesamg|e63|2018|amg", "nio|es7|2022|", "dodge|challenger|2016|", "chery|fulwint9|2024|",
    "buick|riviera|1968|", "chevrolet|camaro|2012|", "nsu|tt|1967|", "fiat|1200cabriolet|1960|", "renault|12|1975|",
    "suzuki|alto|2015|lapin", "fiat|850|1968|", "honda|civic|1975|",
  ],
  topSpeedKmh: [
    "volkswagen|golf|2024|gti", "dodge|charger|2018|srthellcat", "bmw|4series|2015|grancoupe", "audi|a5|2014|",
    "mercedesbenz|cclasscoupe|2017|amgline", "jaguar|xe|2016|", "renault|5etechelectric|2024|", "vinfast|vfe34|2022|",
    "vinfast|vf5|2023|", "ford|f1|1951|", "chevrolet|c10|1965|", "landrover|defender|1994|90",
  ],
  zeroTo100: [
    "pontiac|deluxe|1939|", "ford|model18|1932|", "chevrolet|belair|1954|", "chevrolet|fleetline|1951|",
    "mitsubishi|pajero|1985|", "toyota|hiace|1995|", "nissan|gtr|2012|", "bmw|m3|2021|g80", "ford|mustang|2021|",
    "mercedesbenz|sclass|2015|w222", "xiaomi|su7|2024|", "audi|a6|2012|",
  ],
  weightKg: [
    "toyota|4runner|2025|trd", "ford|edgel|2023|", "buick|electra225|1972|", "jeep|grandcherokeetrailhawk|2019|",
    "isuzu|mux|2021|b7plus", "infiniti|qx60|2018|", "lotus|elise|2001|", "datsun|240z|1972|", "citroen|saxo|2002|",
    "fiat|cinquecento|1995|", "suzuki|baleno|2018|", "smart|fortwo|2013|",
  ],
  engineCc: [
    "amc|javelin|1973|", "chevrolet|elcaminoss|1968|", "oldsmobile|dynamic88|1961|", "mercury|monterey|1963|",
    "ford|thunderbird|1965|", "chrysler|newport|1966|", "ds|4|2021|", "nsu|ro80|1969|", "fiat|500x|2020|",
    "opel|grandland|2022|", "ford|focus|2025|", "citroen|c5aircross|2023|",
  ],
  marketValueUsd: [
    "dodge|superbee|1970|superbee", "mazda|rx7|2001|", "chevrolet|belairwagon|1957|",
    "chevrolet|corvette|1969|stingray", "bmw|5series|2021|525li", "jeep|wrangler|2024|unlimited4wd",
    "mebea|robin|1976|", "alfaromeo|147|2004|", "volkswagen|passat|2002|", "skoda|octavia|2001|", "rover|75|1999|",
  ],
  numberBuilt: [
    "toyota|camry|2012|", "hyundai|elantra|2017|", "toyota|rav4|2015|", "hyundai|tucson|2019|",
    "ferrari|mondial|1983|qv", "fiat|dinocoupe|1969|", "subaru|chiffon|2018|", "suzuki|twin|2004|",
  ],
};
