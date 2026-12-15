# Business details / تفاصيل المنشأة

The profile fields every participant fills in: the five shared ones, then the
`details` of their role (API.md "Profile details keys"). For each field: the
key the API takes, its label in the app in English and Arabic, and what to write in it.
The labels are the ones the site shows (`src/i18n/locales/en.js` and `ar.js`,
`profileFields`). Every field is required unless it says otherwise.

حقول البروفايل التي يعبّئها كل مشارك: خمسة حقول مشتركة، ثم تفاصيل دوره
(`details`). لكل حقل: المفتاح الذي يأخذه الـ API، واسمه في الموقع بالإنجليزية والعربية،
وماذا يُكتب فيه. كل الحقول مطلوبة إلا إذا ذُكر غير ذلك.

Last updated: 2026-12-13.

## Shared fields / الحقول المشتركة

Every role. / لكل الأدوار.

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `name` | Name | الاسم | The name of the farm, company or facility, as it should appear to other participants and on the public batch page. Up to 255 characters. | اسم المزرعة أو الشركة أو المنشأة كما يظهر للمشاركين الآخرين وعلى صفحة الدفعة العامة. حتى 255 حرفًا. |
| `location` | Location | الموقع | The town or city of the site, typed or picked on the map. Free text, also shown on the public batch page. Up to 255 characters. | البلدة أو المدينة التي فيها الموقع، تُكتب أو تُختار من الخريطة. نص حر، ويظهر أيضًا على صفحة الدفعة العامة. حتى 255 حرفًا. |
| `latitude`, `longitude` | Map point | النقطة على الخريطة | (optional, Settings only) Set by the map or "Use my location", not typed. | (اختيارية، من الإعدادات فقط) تُحدَّد من الخريطة أو من "استخدم موقعي"، ولا تُكتب. |
| `contactPhone` | Phone | الهاتف | A number the team can be reached on, with the country code, for example +970599123456. Not public. | رقم للتواصل مع الفريق، مع مفتاح الدولة، مثل +970599123456. لا يظهر للعامة. |
| `email` | Email | البريد الإلكتروني | An address the team reads. Not public. | عنوان يقرؤه الفريق. لا يظهر للعامة. |
| `address` | Postal address | العنوان البريدي | Street, building and town, for letters and visits. Not public. | الشارع والمبنى والبلدة، للمراسلات والزيارات. لا يظهر للعامة. |

- [ ] `name`: Name / الاسم
- [ ] `location`: Location / الموقع
- [ ] `latitude`, `longitude`: Map point / النقطة على الخريطة
- [ ] `contactPhone`: Phone / الهاتف
- [ ] `email`: Email / البريد الإلكتروني
- [ ] `address`: Postal address / العنوان البريدي

## Farmer / المزارع

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `farmName` | Farm name | اسم المزرعة | The name of the farm or the olive grove. Up to 255 characters. | اسم المزرعة أو كرم الزيتون. حتى 255 حرفًا. |
| `certificationDetails` | Quality certifications | شهادات الجودة | Certificates the farm holds, for example organic or GlobalG.A.P., with the issuer and the end date. If there are none, write "None". | الشهادات التي تحملها المزرعة، مثل الزراعة العضوية أو GlobalG.A.P.، مع الجهة المانحة وتاريخ الانتهاء. إن لم توجد، اكتب "لا يوجد". |

- [x] `farmName`: Farm name / اسم المزرعة
- [ ] `certificationDetails`: Quality certifications / شهادات الجودة

## Transporter / الناقل

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `companyName` | Company name | اسم الشركة | The transport company, or the driver's name when working alone. Up to 255 characters. | شركة النقل، أو اسم السائق إذا كان يعمل وحده. حتى 255 حرفًا. |
| `vehicleDetails` | Vehicles | المركبات | The trucks used for olives and oil: type, plate number, capacity and whether they are cooled or covered. | الشاحنات المستخدمة لنقل الزيتون والزيت: النوع ورقم اللوحة والحمولة، وهل هي مبرّدة أو مغطّاة. |
| `licenseDetails` | Transport license | رخصة النقل | The licence number, the authority that issued it and its end date. | رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |

- [x] `companyName`: Company name / اسم الشركة
- [ ] `vehicleDetails`: Vehicles / المركبات
- [ ] `licenseDetails`: Transport license / رخصة النقل

## Olive mill / المعصرة

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `facilityName` | Facility name | اسم المنشأة | The name of the mill. Up to 255 characters. | اسم المعصرة. حتى 255 حرفًا. |
| `processingCapacity` | Processing capacity | القدرة الإنتاجية | How many olives the mill can press, as a number greater than 0. | كمية الزيتون التي تستطيع المعصرة عصرها، رقم أكبر من 0. |
| `certificationDetails` | Quality certifications | شهادات الجودة | For example ISO 22000 or HACCP, with the issuer and the end date. If there are none, write "None". | مثل ISO 22000 أو HACCP، مع الجهة المانحة وتاريخ الانتهاء. إن لم توجد، اكتب "لا يوجد". |

- [x] `facilityName`: Facility name / اسم المنشأة
- [ ] `processingCapacity`: Processing capacity / القدرة الإنتاجية
- [ ] `certificationDetails`: Quality certifications / شهادات الجودة

## Storage / التخزين

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `facilityName` | Facility name | اسم المنشأة | The name of the store. Up to 255 characters. | اسم المخزن. حتى 255 حرفًا. |
| `storageCapacity` | Storage capacity | سعة التخزين | How much oil the store can hold, as a number greater than 0. | كمية الزيت التي يتسع لها المخزن، رقم أكبر من 0. |
| `storageConditions` | Storage conditions | ظروف التخزين | How the oil is kept: tanks (steel or other), temperature, light and air. | كيف يُحفظ الزيت: الخزانات (ستانلس أو غيرها)، والحرارة، والضوء، والتهوية. |
| `certificationDetails` | Quality certifications | شهادات الجودة | For example ISO 22000 or HACCP, with the issuer and the end date. If there are none, write "None". | مثل ISO 22000 أو HACCP، مع الجهة المانحة وتاريخ الانتهاء. إن لم توجد، اكتب "لا يوجد". |

- [x] `facilityName`: Facility name / اسم المنشأة
- [ ] `storageCapacity`: Storage capacity / سعة التخزين
- [ ] `storageConditions`: Storage conditions / ظروف التخزين
- [ ] `certificationDetails`: Quality certifications / شهادات الجودة

## Exporter / المصدّر

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `companyName` | Company name | اسم الشركة | The export company. Up to 255 characters. | شركة التصدير. حتى 255 حرفًا. |
| `exportLicenseDetails` | Export license | رخصة التصدير | The licence number, the authority that issued it and its end date. | رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |
| `destinationMarkets` | Destination markets | أسواق الوجهة | The markets the company exports to, one or more from the list (Jordan, Gulf states, Europe, North America, Other). | الأسواق التي تصدّر إليها الشركة، واحد أو أكثر من القائمة (الأردن، دول الخليج، أوروبا، أمريكا الشمالية، أخرى). |
| `destinationMarketsOther` | Other markets | أسواق أخرى | (only with "Other") The other countries or regions, for example "Turkey, Malaysia". Up to 255 characters. | (فقط مع "أخرى") الدول أو المناطق الأخرى، مثل "تركيا، ماليزيا". حتى 255 حرفًا. |

- [x] `companyName`: Company name / اسم الشركة
- [ ] `exportLicenseDetails`: Export license / رخصة التصدير
- [ ] `destinationMarkets`: Destination markets / أسواق الوجهة
- [ ] `destinationMarketsOther`: Other markets / أسواق أخرى

## Importer / المستورد

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `businessName` | Business name | اسم المنشأة التجارية | The import company. Up to 255 characters. | شركة الاستيراد. حتى 255 حرفًا. |
| `importLicenseDetails` | Import license | رخصة الاستيراد | The licence number, the authority and the country that issued it, and its end date. | رقم الرخصة والجهة والدولة التي أصدرتها وتاريخ انتهائها. |
| `distributionDetails` | Distribution | التوزيع | Where the oil goes after import: the cities or countries and the kind of shops it is sold to. | أين يذهب الزيت بعد الاستيراد: المدن أو الدول ونوع المحلات التي يُباع لها. |

- [x] `businessName`: Business name / اسم المنشأة التجارية
- [ ] `importLicenseDetails`: Import license / رخصة الاستيراد
- [ ] `distributionDetails`: Distribution / التوزيع

## Retailer / البائع

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `businessName` | Business name | اسم المنشأة التجارية | The shop's name. Up to 255 characters. | اسم المحل. حتى 255 حرفًا. |
| `retailLicenseDetails` | Retail license | رخصة البيع | The licence number, the authority that issued it and its end date. | رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |
| `businessType` | Business type | نوع النشاط | One from the list (Supermarket, Grocery, Specialty store, Online shop, Wholesaler, Other). | واحد من القائمة (سوبرماركت، بقالة، متجر متخصص، متجر إلكتروني، تاجر جملة، أخرى). |
| `businessTypeOther` | Other business type | نوع نشاط آخر | (only with "Other") What the business is, for example "Farmers market stall". Up to 255 characters. | (فقط مع "أخرى") ما هو النشاط، مثل "بسطة في سوق المزارعين". حتى 255 حرفًا. |

- [x] `businessName`: Business name / اسم المنشأة التجارية
- [ ] `retailLicenseDetails`: Retail license / رخصة البيع
- [ ] `businessType`: Business type / نوع النشاط
- [ ] `businessTypeOther`: Other business type / نوع نشاط آخر
