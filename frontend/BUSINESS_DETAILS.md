# Business details / تفاصيل المنشأة

The profile fields every participant fills in: the five shared ones, then the
`details` of their role (API.md "Profile details keys"). For each field: the
key the API takes, its label, and what to write in it, in English and Arabic.
The labels are the ones the site shows (`src/i18n/locales/en.js` and `ar.js`,
`profileFields`). Every field is required unless it says otherwise.

حقول البروفايل التي يعبّئها كل مشارك: خمسة حقول مشتركة، ثم تفاصيل دوره
(`details`). لكل حقل: المفتاح الذي يأخذه الـ API، واسمه، وماذا يُكتب فيه،
بالإنجليزية والعربية. كل الحقول مطلوبة إلا إذا ذُكر غير ذلك.

Last updated: 2026-12-13.

## Shared fields / الحقول المشتركة

Every role. / لكل الأدوار.

| Key | English | العربية |
| --- | --- | --- |
| `name` | **Name**: the name of the farm, company or facility, as it should appear to other participants and on the public batch page. Up to 255 characters. | **الاسم**: اسم المزرعة أو الشركة أو المنشأة كما يظهر للمشاركين الآخرين وعلى صفحة الدفعة العامة. حتى 255 حرفًا. |
| `location` | **Location**: the town or city of the site, typed or picked on the map. Free text, also shown on the public batch page. Up to 255 characters. | **الموقع**: البلدة أو المدينة التي فيها الموقع، تُكتب أو تُختار من الخريطة. نص حر، ويظهر أيضًا على صفحة الدفعة العامة. حتى 255 حرفًا. |
| `latitude`, `longitude` | **Map point** (optional, Settings only): set by the map or "Use my location", not typed. | **النقطة على الخريطة** (اختيارية، من الإعدادات فقط): تُحدَّد من الخريطة أو من "استخدم موقعي"، ولا تُكتب. |
| `contactPhone` | **Phone**: a number the team can be reached on, with the country code, for example +970599123456. Not public. | **الهاتف**: رقم للتواصل مع الفريق، مع مفتاح الدولة، مثل +970599123456. لا يظهر للعامة. |
| `email` | **Email**: an address the team reads. Not public. | **البريد الإلكتروني**: عنوان يقرؤه الفريق. لا يظهر للعامة. |
| `address` | **Postal address**: street, building and town, for letters and visits. Not public. | **العنوان البريدي**: الشارع والمبنى والبلدة، للمراسلات والزيارات. لا يظهر للعامة. |

## Farmer / المزارع

| Key | English | العربية |
| --- | --- | --- |
| `farmName` | **Farm name**: the name of the farm or the olive grove. Up to 255 characters. | **اسم المزرعة**: اسم المزرعة أو كرم الزيتون. حتى 255 حرفًا. |
| `certificationDetails` | **Quality certifications**: certificates the farm holds, for example organic or GlobalG.A.P., with the issuer and the end date. If there are none, write "None". | **شهادات الجودة**: الشهادات التي تحملها المزرعة، مثل الزراعة العضوية أو GlobalG.A.P.، مع الجهة المانحة وتاريخ الانتهاء. إن لم توجد، اكتب "لا يوجد". |

## Transporter / الناقل

| Key | English | العربية |
| --- | --- | --- |
| `companyName` | **Company name**: the transport company, or the driver's name when working alone. Up to 255 characters. | **اسم الشركة**: شركة النقل، أو اسم السائق إذا كان يعمل وحده. حتى 255 حرفًا. |
| `vehicleDetails` | **Vehicles**: the trucks used for olives and oil: type, plate number, capacity and whether they are cooled or covered. | **المركبات**: الشاحنات المستخدمة لنقل الزيتون والزيت: النوع ورقم اللوحة والحمولة، وهل هي مبرّدة أو مغطّاة. |
| `licenseDetails` | **Transport license**: the licence number, the authority that issued it and its end date. | **رخصة النقل**: رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |

## Olive mill / المعصرة

| Key | English | العربية |
| --- | --- | --- |
| `facilityName` | **Facility name**: the name of the mill. Up to 255 characters. | **اسم المنشأة**: اسم المعصرة. حتى 255 حرفًا. |
| `processingCapacity` | **Processing capacity**: how many olives the mill can press, as a number greater than 0. | **القدرة الإنتاجية**: كمية الزيتون التي تستطيع المعصرة عصرها، رقم أكبر من 0. |
| `certificationDetails` | **Quality certifications**: for example ISO 22000 or HACCP, with the issuer and the end date. If there are none, write "None". | **شهادات الجودة**: مثل ISO 22000 أو HACCP، مع الجهة المانحة وتاريخ الانتهاء. إن لم توجد، اكتب "لا يوجد". |

## Storage / التخزين

| Key | English | العربية |
| --- | --- | --- |
| `facilityName` | **Facility name**: the name of the store. Up to 255 characters. | **اسم المنشأة**: اسم المخزن. حتى 255 حرفًا. |
| `storageCapacity` | **Storage capacity**: how much oil the store can hold, as a number greater than 0. | **سعة التخزين**: كمية الزيت التي يتسع لها المخزن، رقم أكبر من 0. |
| `storageConditions` | **Storage conditions**: how the oil is kept: tanks (steel or other), temperature, light and air. | **ظروف التخزين**: كيف يُحفظ الزيت: الخزانات (ستانلس أو غيرها)، والحرارة، والضوء، والتهوية. |
| `certificationDetails` | **Quality certifications**: for example ISO 22000 or HACCP, with the issuer and the end date. If there are none, write "None". | **شهادات الجودة**: مثل ISO 22000 أو HACCP، مع الجهة المانحة وتاريخ الانتهاء. إن لم توجد، اكتب "لا يوجد". |

## Exporter / المصدّر

| Key | English | العربية |
| --- | --- | --- |
| `companyName` | **Company name**: the export company. Up to 255 characters. | **اسم الشركة**: شركة التصدير. حتى 255 حرفًا. |
| `exportLicenseDetails` | **Export license**: the licence number, the authority that issued it and its end date. | **رخصة التصدير**: رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |
| `destinationMarkets` | **Destination markets**: the markets the company exports to, one or more from the list (Jordan, Gulf states, Europe, North America, Other). | **أسواق الوجهة**: الأسواق التي تصدّر إليها الشركة، واحد أو أكثر من القائمة (الأردن، دول الخليج، أوروبا، أمريكا الشمالية، أخرى). |
| `destinationMarketsOther` | **Other markets** (only with "Other"): the other countries or regions, for example "Turkey, Malaysia". Up to 255 characters. | **أسواق أخرى** (فقط مع "أخرى"): الدول أو المناطق الأخرى، مثل "تركيا، ماليزيا". حتى 255 حرفًا. |

## Importer / المستورد

| Key | English | العربية |
| --- | --- | --- |
| `businessName` | **Business name**: the import company. Up to 255 characters. | **اسم المنشأة التجارية**: شركة الاستيراد. حتى 255 حرفًا. |
| `importLicenseDetails` | **Import license**: the licence number, the authority and the country that issued it, and its end date. | **رخصة الاستيراد**: رقم الرخصة والجهة والدولة التي أصدرتها وتاريخ انتهائها. |
| `distributionDetails` | **Distribution**: where the oil goes after import: the cities or countries and the kind of shops it is sold to. | **التوزيع**: أين يذهب الزيت بعد الاستيراد: المدن أو الدول ونوع المحلات التي يُباع لها. |

## Retailer / البائع

| Key | English | العربية |
| --- | --- | --- |
| `businessName` | **Business name**: the shop's name. Up to 255 characters. | **اسم المنشأة التجارية**: اسم المحل. حتى 255 حرفًا. |
| `retailLicenseDetails` | **Retail license**: the licence number, the authority that issued it and its end date. | **رخصة البيع**: رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |
| `businessType` | **Business type**: one from the list (Supermarket, Grocery, Specialty store, Online shop, Wholesaler, Other). | **نوع النشاط**: واحد من القائمة (سوبرماركت، بقالة، متجر متخصص، متجر إلكتروني، تاجر جملة، أخرى). |
| `businessTypeOther` | **Other business type** (only with "Other"): what the business is, for example "Farmers market stall". Up to 255 characters. | **نوع نشاط آخر** (فقط مع "أخرى"): ما هو النشاط، مثل "بسطة في سوق المزارعين". حتى 255 حرفًا. |
