import { z } from "zod";

const option = (code, en, ar) => ({ code, en, ar });
const OTHER = option("other", "Other", "أخرى");

const category = (values, otherField = null) => ({ otherField, values });

const CONDITION_LEVELS = [
  option("good", "Good", "جيدة"),
  option("acceptable", "Acceptable", "مقبولة"),
  option("poor", "Poor", "سيئة"),
];

export const CATEGORIES = {
  location: category([
    option("jenin", "Jenin", "جنين"),
    option("tubas", "Tubas", "طوباس"),
    option("tulkarm", "Tulkarm", "طولكرم"),
    option("nablus", "Nablus", "نابلس"),
    option("qalqilya", "Qalqilya", "قلقيلية"),
    option("salfit", "Salfit", "سلفيت"),
    option("ramallah_al_bireh", "Ramallah and Al-Bireh", "رام الله والبيرة"),
    option("jericho", "Jericho", "أريحا"),
    option("jerusalem", "Jerusalem", "القدس"),
    option("bethlehem", "Bethlehem", "بيت لحم"),
    option("hebron", "Hebron", "الخليل"),
    option("north_gaza", "North Gaza", "شمال غزة"),
    option("gaza", "Gaza", "غزة"),
    option("deir_al_balah", "Deir al-Balah", "دير البلح"),
    option("khan_yunis", "Khan Yunis", "خان يونس"),
    option("rafah", "Rafah", "رفح"),
  ]),
  olive_type: category(
    [
      option("nabali", "Nabali", "نبالي"),
      option("nabali_mohassan", "Improved Nabali", "نبالي محسّن"),
      option("souri", "Souri", "صوري"),
      option("k18", "K18", "K18"),
      option("rumi", "Rumi", "رومي"),
      OTHER,
    ],
    "olive_type_other",
  ),
  cultivation_method: category(
    [
      option("traditional_rain_fed", "Traditional rain-fed", "بعلي تقليدي"),
      option("organic", "Organic", "عضوي"),
      option("intensive", "Intensive", "مكثّف"),
      OTHER,
    ],
    "cultivation_method_other",
  ),
  irrigation_method: category(
    [
      option("rain_fed", "Rain-fed", "بعلي"),
      option("drip", "Drip irrigation", "ري بالتنقيط"),
      option("supplementary", "Supplementary irrigation", "ري تكميلي"),
      OTHER,
    ],
    "irrigation_method_other",
  ),
  harvesting_method: category(
    [
      option("hand_picked", "Hand-picked", "قطف يدوي"),
      option(
        "hand_picked_nets",
        "Hand-picked onto nets",
        "قطف يدوي على الشوادر",
      ),
      option("mechanical_combs", "Mechanical combs", "أمشاط آلية"),
      option("mechanical_shaker", "Mechanical shaker", "هزّازة آلية"),
      OTHER,
    ],
    "harvesting_method_other",
  ),
  pickup_condition: category(CONDITION_LEVELS),
  olive_condition: category([
    option("fresh", "Fresh", "طازج"),
    option("slightly_bruised", "Slightly bruised", "فيه رضوض خفيفة"),
    option("partly_damaged", "Partly damaged", "تالف جزئياً"),
  ]),
  oil_condition: category([
    option("clear", "Clear", "صافٍ"),
    option("cloudy", "Cloudy", "عكر"),
    option("sediment", "With sediment", "فيه رواسب"),
  ]),
  packaging_condition: category([
    option("sealed_intact", "Sealed and intact", "مغلق وسليم"),
    option("minor_damage", "Minor damage", "ضرر بسيط"),
    option("damaged_leaking", "Damaged or leaking", "تالف أو يسرّب"),
  ]),
  delay_reason: category(
    [
      option("checkpoint", "Checkpoint", "حاجز"),
      option("road_closure", "Road closure", "إغلاق طريق"),
      option("truck_breakdown", "Truck breakdown", "عطل في الشاحنة"),
      option("weather", "Weather", "الطقس"),
      option("traffic", "Traffic", "أزمة سير"),
      OTHER,
    ],
    "delay_reason_other",
  ),
  delay_location: category(
    [
      option("huwwara", "Huwwara", "حوارة"),
      option("zatara", "Zatara", "زعترة"),
      option("qalandia", "Qalandia", "قلنديا"),
      option("container", "Container (Wadi al-Nar)", "الكونتينر (وادي النار)"),
      option("beit_furik", "Beit Furik", "بيت فوريك"),
      option("jaba", "Jaba'", "جبع"),
      option("deir_sharaf", "Deir Sharaf", "دير شرف"),
      OTHER,
    ],
    "delay_location_other",
  ),
  arrival_condition: category(CONDITION_LEVELS),
  olive_quality: category([
    option("premium", "Premium", "ممتاز"),
    option("grade_a", "Grade A", "درجة أولى"),
    option("grade_b", "Grade B", "درجة ثانية"),
    option("grade_c", "Grade C", "درجة ثالثة"),
  ]),
  storage_condition: category([
    option(
      "cool_ventilated_hall",
      "Cool ventilated hall",
      "قاعة باردة جيدة التهوية",
    ),
    option("shaded_area", "Shaded area", "مكان مظلل"),
    option("open_air", "Open air", "في الهواء الطلق"),
  ]),
  extraction_method: category(
    [
      option("cold_press", "Cold press", "عصر على البارد"),
      option("two_phase", "Two-phase centrifuge", "طرد مركزي ثنائي المراحل"),
      option(
        "three_phase",
        "Three-phase centrifuge",
        "طرد مركزي ثلاثي المراحل",
      ),
      option(
        "traditional_stone_press",
        "Traditional stone press",
        "معصرة حجرية تقليدية",
      ),
      OTHER,
    ],
    "extraction_method_other",
  ),
  oil_quality: category([
    option("extra_virgin", "Extra virgin", "بكر ممتاز"),
    option("virgin", "Virgin", "بكر"),
    option("ordinary_virgin", "Ordinary virgin", "بكر عادي"),
    option("lampante", "Lampante", "زيت وقّاد"),
  ]),
  packaging_type: category(
    [
      option("tin_16l", "16-litre tin", "تنكة 16 لتر"),
      option("glass_bottles", "Glass bottles", "قناني زجاج"),
      option("plastic_jerrycans", "Plastic jerrycans", "جالونات بلاستيك"),
      option("bulk_tank", "Bulk tank", "خزان سائب"),
      OTHER,
    ],
    "packaging_type_other",
  ),
  product_condition: category(CONDITION_LEVELS),
  businessType: category(
    [
      option("supermarket", "Supermarket", "سوبرماركت"),
      option("grocery", "Grocery", "بقالة"),
      option("specialty_store", "Specialty store", "متجر متخصص"),
      option("online_shop", "Online shop", "متجر إلكتروني"),
      option("wholesaler", "Wholesaler", "تاجر جملة"),
      OTHER,
    ],
    "businessTypeOther",
  ),
  destinationMarkets: category(
    [
      option("jordan", "Jordan", "الأردن"),
      option("gulf", "Gulf states", "دول الخليج"),
      option("europe", "Europe", "أوروبا"),
      option("north_america", "North America", "أمريكا الشمالية"),
      OTHER,
    ],
    "destinationMarketsOther",
  ),
};

export const categorySchema = (field) =>
  z.enum(CATEGORIES[field].values.map((value) => value.code));

const otherTextSchema = z
  .string()
  .trim()
  .min(1, "must not be empty")
  .max(255)
  .optional();

export const otherFields = (...fields) =>
  Object.fromEntries(
    fields.map((field) => [CATEGORIES[field].otherField, otherTextSchema]),
  );

export const otherRule =
  (...fields) =>
  (value, ctx) => {
    for (const field of fields) {
      const { otherField } = CATEGORIES[field];
      const picked = [value[field]].flat().includes("other");
      if (picked && value[otherField] === undefined) {
        ctx.addIssue({
          code: "custom",
          path: [otherField],
          message: `required when ${field} is other`,
        });
      }
      if (!picked && value[otherField] !== undefined) {
        ctx.addIssue({
          code: "custom",
          path: [otherField],
          message: `only allowed when ${field} is other`,
        });
      }
    }
  };

export const destinationMarketsSchema = z
  .array(categorySchema("destinationMarkets"))
  .min(1)
  .refine(
    (codes) => new Set(codes).size === codes.length,
    "destinationMarkets must not repeat a market",
  );
