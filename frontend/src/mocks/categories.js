// GET /categories, as the backend sends it (backend/src/validation/categories.js,
// commit 20d3684). Mock mode only.
export const categoriesMock = async () => ({
  categories: {
    location: {
      otherField: null,
      values: [
        {
          code: "jenin",
          en: "Jenin",
          ar: "جنين",
        },
        {
          code: "tubas",
          en: "Tubas",
          ar: "طوباس",
        },
        {
          code: "tulkarm",
          en: "Tulkarm",
          ar: "طولكرم",
        },
        {
          code: "nablus",
          en: "Nablus",
          ar: "نابلس",
        },
        {
          code: "qalqilya",
          en: "Qalqilya",
          ar: "قلقيلية",
        },
        {
          code: "salfit",
          en: "Salfit",
          ar: "سلفيت",
        },
        {
          code: "ramallah_al_bireh",
          en: "Ramallah and Al-Bireh",
          ar: "رام الله والبيرة",
        },
        {
          code: "jericho",
          en: "Jericho",
          ar: "أريحا",
        },
        {
          code: "jerusalem",
          en: "Jerusalem",
          ar: "القدس",
        },
        {
          code: "bethlehem",
          en: "Bethlehem",
          ar: "بيت لحم",
        },
        {
          code: "hebron",
          en: "Hebron",
          ar: "الخليل",
        },
        {
          code: "north_gaza",
          en: "North Gaza",
          ar: "شمال غزة",
        },
        {
          code: "gaza",
          en: "Gaza",
          ar: "غزة",
        },
        {
          code: "deir_al_balah",
          en: "Deir al-Balah",
          ar: "دير البلح",
        },
        {
          code: "khan_yunis",
          en: "Khan Yunis",
          ar: "خان يونس",
        },
        {
          code: "rafah",
          en: "Rafah",
          ar: "رفح",
        },
      ],
    },
    olive_type: {
      otherField: "olive_type_other",
      values: [
        {
          code: "nabali",
          en: "Nabali",
          ar: "نبالي",
        },
        {
          code: "nabali_mohassan",
          en: "Improved Nabali",
          ar: "نبالي محسّن",
        },
        {
          code: "souri",
          en: "Souri",
          ar: "صوري",
        },
        {
          code: "k18",
          en: "K18",
          ar: "K18",
        },
        {
          code: "rumi",
          en: "Rumi",
          ar: "رومي",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    cultivation_method: {
      otherField: "cultivation_method_other",
      values: [
        {
          code: "traditional_rain_fed",
          en: "Traditional rain-fed",
          ar: "بعلي تقليدي",
        },
        {
          code: "organic",
          en: "Organic",
          ar: "عضوي",
        },
        {
          code: "intensive",
          en: "Intensive",
          ar: "مكثّف",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    irrigation_method: {
      otherField: "irrigation_method_other",
      values: [
        {
          code: "rain_fed",
          en: "Rain-fed",
          ar: "بعلي",
        },
        {
          code: "drip",
          en: "Drip irrigation",
          ar: "ري بالتنقيط",
        },
        {
          code: "supplementary",
          en: "Supplementary irrigation",
          ar: "ري تكميلي",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    harvesting_method: {
      otherField: "harvesting_method_other",
      values: [
        {
          code: "hand_picked",
          en: "Hand-picked",
          ar: "قطف يدوي",
        },
        {
          code: "hand_picked_nets",
          en: "Hand-picked onto nets",
          ar: "قطف يدوي على الشوادر",
        },
        {
          code: "mechanical_combs",
          en: "Mechanical combs",
          ar: "أمشاط آلية",
        },
        {
          code: "mechanical_shaker",
          en: "Mechanical shaker",
          ar: "هزّازة آلية",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    pickup_condition: {
      otherField: null,
      values: [
        {
          code: "good",
          en: "Good",
          ar: "جيدة",
        },
        {
          code: "acceptable",
          en: "Acceptable",
          ar: "مقبولة",
        },
        {
          code: "poor",
          en: "Poor",
          ar: "سيئة",
        },
      ],
    },
    olive_condition: {
      otherField: null,
      values: [
        {
          code: "fresh",
          en: "Fresh",
          ar: "طازج",
        },
        {
          code: "slightly_bruised",
          en: "Slightly bruised",
          ar: "فيه رضوض خفيفة",
        },
        {
          code: "partly_damaged",
          en: "Partly damaged",
          ar: "تالف جزئياً",
        },
      ],
    },
    oil_condition: {
      otherField: null,
      values: [
        {
          code: "clear",
          en: "Clear",
          ar: "صافٍ",
        },
        {
          code: "cloudy",
          en: "Cloudy",
          ar: "عكر",
        },
        {
          code: "sediment",
          en: "With sediment",
          ar: "فيه رواسب",
        },
      ],
    },
    packaging_condition: {
      otherField: null,
      values: [
        {
          code: "sealed_intact",
          en: "Sealed and intact",
          ar: "مغلق وسليم",
        },
        {
          code: "minor_damage",
          en: "Minor damage",
          ar: "ضرر بسيط",
        },
        {
          code: "damaged_leaking",
          en: "Damaged or leaking",
          ar: "تالف أو يسرّب",
        },
      ],
    },
    delay_reason: {
      otherField: "delay_reason_other",
      values: [
        {
          code: "checkpoint",
          en: "Checkpoint",
          ar: "حاجز",
        },
        {
          code: "road_closure",
          en: "Road closure",
          ar: "إغلاق طريق",
        },
        {
          code: "truck_breakdown",
          en: "Truck breakdown",
          ar: "عطل في الشاحنة",
        },
        {
          code: "weather",
          en: "Weather",
          ar: "الطقس",
        },
        {
          code: "traffic",
          en: "Traffic",
          ar: "أزمة سير",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    delay_location: {
      otherField: "delay_location_other",
      values: [
        {
          code: "huwwara",
          en: "Huwwara",
          ar: "حوارة",
        },
        {
          code: "zatara",
          en: "Zatara",
          ar: "زعترة",
        },
        {
          code: "qalandia",
          en: "Qalandia",
          ar: "قلنديا",
        },
        {
          code: "container",
          en: "Container (Wadi al-Nar)",
          ar: "الكونتينر (وادي النار)",
        },
        {
          code: "beit_furik",
          en: "Beit Furik",
          ar: "بيت فوريك",
        },
        {
          code: "jaba",
          en: "Jaba'",
          ar: "جبع",
        },
        {
          code: "deir_sharaf",
          en: "Deir Sharaf",
          ar: "دير شرف",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    arrival_condition: {
      otherField: null,
      values: [
        {
          code: "good",
          en: "Good",
          ar: "جيدة",
        },
        {
          code: "acceptable",
          en: "Acceptable",
          ar: "مقبولة",
        },
        {
          code: "poor",
          en: "Poor",
          ar: "سيئة",
        },
      ],
    },
    olive_quality: {
      otherField: null,
      values: [
        {
          code: "premium",
          en: "Premium",
          ar: "ممتاز",
        },
        {
          code: "grade_a",
          en: "Grade A",
          ar: "درجة أولى",
        },
        {
          code: "grade_b",
          en: "Grade B",
          ar: "درجة ثانية",
        },
        {
          code: "grade_c",
          en: "Grade C",
          ar: "درجة ثالثة",
        },
      ],
    },
    storage_condition: {
      otherField: null,
      values: [
        {
          code: "cool_ventilated_hall",
          en: "Cool ventilated hall",
          ar: "قاعة باردة جيدة التهوية",
        },
        {
          code: "shaded_area",
          en: "Shaded area",
          ar: "مكان مظلل",
        },
        {
          code: "open_air",
          en: "Open air",
          ar: "في الهواء الطلق",
        },
      ],
    },
    extraction_method: {
      otherField: "extraction_method_other",
      values: [
        {
          code: "cold_press",
          en: "Cold press",
          ar: "عصر على البارد",
        },
        {
          code: "two_phase",
          en: "Two-phase centrifuge",
          ar: "طرد مركزي ثنائي المراحل",
        },
        {
          code: "three_phase",
          en: "Three-phase centrifuge",
          ar: "طرد مركزي ثلاثي المراحل",
        },
        {
          code: "traditional_stone_press",
          en: "Traditional stone press",
          ar: "معصرة حجرية تقليدية",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    oil_quality: {
      otherField: null,
      values: [
        {
          code: "extra_virgin",
          en: "Extra virgin",
          ar: "بكر ممتاز",
        },
        {
          code: "virgin",
          en: "Virgin",
          ar: "بكر",
        },
        {
          code: "ordinary_virgin",
          en: "Ordinary virgin",
          ar: "بكر عادي",
        },
        {
          code: "lampante",
          en: "Lampante",
          ar: "زيت وقّاد",
        },
      ],
    },
    packaging_type: {
      otherField: "packaging_type_other",
      values: [
        {
          code: "tin_16l",
          en: "16-litre tin",
          ar: "تنكة 16 لتر",
        },
        {
          code: "glass_bottles",
          en: "Glass bottles",
          ar: "قناني زجاج",
        },
        {
          code: "plastic_jerrycans",
          en: "Plastic jerrycans",
          ar: "جالونات بلاستيك",
        },
        {
          code: "bulk_tank",
          en: "Bulk tank",
          ar: "خزان سائب",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    product_condition: {
      otherField: null,
      values: [
        {
          code: "good",
          en: "Good",
          ar: "جيدة",
        },
        {
          code: "acceptable",
          en: "Acceptable",
          ar: "مقبولة",
        },
        {
          code: "poor",
          en: "Poor",
          ar: "سيئة",
        },
      ],
    },
    businessType: {
      otherField: "businessTypeOther",
      values: [
        {
          code: "supermarket",
          en: "Supermarket",
          ar: "سوبرماركت",
        },
        {
          code: "grocery",
          en: "Grocery",
          ar: "بقالة",
        },
        {
          code: "specialty_store",
          en: "Specialty store",
          ar: "متجر متخصص",
        },
        {
          code: "online_shop",
          en: "Online shop",
          ar: "متجر إلكتروني",
        },
        {
          code: "wholesaler",
          en: "Wholesaler",
          ar: "تاجر جملة",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
    destinationMarkets: {
      otherField: "destinationMarketsOther",
      values: [
        {
          code: "jordan",
          en: "Jordan",
          ar: "الأردن",
        },
        {
          code: "gulf",
          en: "Gulf states",
          ar: "دول الخليج",
        },
        {
          code: "europe",
          en: "Europe",
          ar: "أوروبا",
        },
        {
          code: "north_america",
          en: "North America",
          ar: "أمريكا الشمالية",
        },
        {
          code: "other",
          en: "Other",
          ar: "أخرى",
        },
      ],
    },
  },
});
