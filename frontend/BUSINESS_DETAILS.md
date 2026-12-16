# Business details / تفاصيل المنشأة

The profile fields every participant fills in: the five shared ones, then the
`details` of their role (API.md "Profile details keys"). For each field: the
key the API takes, its label in the app in English and Arabic, and what to write in it.
The labels are the ones the site shows (`src/i18n/locales/en.js` and `ar.js`,
`profileFields`). Every field is required unless it says otherwise.

حقول البروفايل التي يعبّئها كل مشارك: خمسة حقول مشتركة، ثم تفاصيل دوره
(`details`). لكل حقل: المفتاح الذي يأخذه الـ API، واسمه في الموقع بالإنجليزية والعربية،
وماذا يُكتب فيه. كل الحقول مطلوبة إلا إذا ذُكر غير ذلك.

Last updated: 2026-12-16. The role `details` have no name keys any more
(`farmName`, `companyName`, `facilityName`, `businessName` were removed by
the backend): `name` above is the only name, for every role.
`certificationDetails` is optional and names the quality certificates; their
PDFs go in `certificateFiles` (up to 10). The licence certificate stays a
separate PDF, required when applying for a role.

آخر تحديث: 2026-12-16. لم تعد في تفاصيل الأدوار حقول للاسم، فحقل الاسم
في الحقول المشتركة هو الاسم الوحيد لكل الأدوار.
شهادات الجودة اختيارية وفيها أسماء الشهادات، وملفاتها
تُرفق تحتها حتى 10 ملفات. شهادة الترخيص ملف منفصل ومطلوب عند طلب الدور.

## Shared fields / الحقول المشتركة

Every role. / لكل الأدوار.

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `name` | Farm, company or facility name | اسم المزرعة أو الشركة أو المنشأة | The name of the farm, company or facility, as it should appear to other participants and on the public batch page. Up to 255 characters. | اسم المزرعة أو الشركة أو المنشأة كما يظهر للمشاركين الآخرين وعلى صفحة الدفعة العامة. حتى 255 حرفًا. |
| `location` | Location | الموقع | The town or city of the site, typed or picked on the map. Free text, also shown on the public batch page. Up to 255 characters. | البلدة أو المدينة التي فيها الموقع، تُكتب أو تُختار من الخريطة. نص حر، ويظهر أيضًا على صفحة الدفعة العامة. حتى 255 حرفًا. |
| `latitude`, `longitude` | Map point | النقطة على الخريطة | (optional, Settings only) Set by the map or "Use my location", not typed. | (اختيارية، من الإعدادات فقط) تُحدَّد من الخريطة أو من "استخدم موقعي"، ولا تُكتب. |
| `contactPhone` | Phone | الهاتف | A number the team can be reached on, with the country code, for example +970599123456. Not public. | رقم للتواصل مع الفريق، مع مفتاح الدولة، مثل +970599123456. لا يظهر للعامة. |
| `email` | Email | البريد الإلكتروني | An address the team reads. Not public. | عنوان يقرؤه الفريق. لا يظهر للعامة. |
| `address` | Postal address | العنوان البريدي | Street, building and town, for letters and visits. Not public. | الشارع والمبنى والبلدة، للمراسلات والزيارات. لا يظهر للعامة. |

- [ ] `name`: Farm, company or facility name / اسم المزرعة أو الشركة أو المنشأة
- [ ] `location`: Location / الموقع
- [ ] `latitude`, `longitude`: Map point / النقطة على الخريطة
- [ ] `contactPhone`: Phone / الهاتف
- [ ] `email`: Email / البريد الإلكتروني
- [ ] `address`: Postal address / العنوان البريدي

## Farmer / المزارع

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `certificationDetails` | Quality certifications | شهادات الجودة | (optional) The names of the farm's quality certificates, for example "Organic, GlobalG.A.P.". Attach their PDFs in the next field. | (اختيارية) أسماء شهادات الجودة للمزرعة، مثل "عضوي، GlobalG.A.P.". أرفق ملفاتها في الحقل التالي. |
| `certificateFiles` | Quality certificate files | ملفات شهادات الجودة | (optional) The PDF of each certificate named above, up to 10 files of 5 MB each. Anyone who reviews the profile opens them from here. | (اختيارية) ملف PDF لكل شهادة مذكورة أعلاه، حتى 10 ملفات بحجم 5 ميغابايت للملف. من يراجع الملف الشخصي يفتحها من هنا. |

- [ ] `certificationDetails`: Quality certifications / شهادات الجودة
- [ ] `certificateFiles`: Quality certificate files / ملفات شهادات الجودة

## Transporter / الناقل

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `vehicleDetails` | Vehicles | المركبات | The trucks used for olives and oil: type, plate number, capacity and whether they are cooled or covered. | الشاحنات المستخدمة لنقل الزيتون والزيت: النوع ورقم اللوحة والحمولة، وهل هي مبرّدة أو مغطّاة. |
| `licenseDetails` | Transport license | رخصة النقل | The licence number, the authority that issued it and its end date. | رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |

- [ ] `vehicleDetails`: Vehicles / المركبات
- [ ] `licenseDetails`: Transport license / رخصة النقل

## Olive mill / المعصرة

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `processingCapacity` | Processing capacity | القدرة الإنتاجية | How many olives the mill can press, as a number greater than 0. | كمية الزيتون التي تستطيع المعصرة عصرها، رقم أكبر من 0. |
| `certificationDetails` | Quality certifications | شهادات الجودة | (optional) The names of the mill's quality certificates, for example "ISO 22000, HACCP". Attach their PDFs in the next field. | (اختيارية) أسماء شهادات الجودة للمعصرة، مثل "ISO 22000، HACCP". أرفق ملفاتها في الحقل التالي. |
| `certificateFiles` | Quality certificate files | ملفات شهادات الجودة | (optional) The PDF of each certificate named above, up to 10 files of 5 MB each. Anyone who reviews the profile opens them from here. | (اختيارية) ملف PDF لكل شهادة مذكورة أعلاه، حتى 10 ملفات بحجم 5 ميغابايت للملف. من يراجع الملف الشخصي يفتحها من هنا. |

- [ ] `processingCapacity`: Processing capacity / القدرة الإنتاجية
- [ ] `certificationDetails`: Quality certifications / شهادات الجودة
- [ ] `certificateFiles`: Quality certificate files / ملفات شهادات الجودة

## Storage / التخزين

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `storageCapacity` | Storage capacity | سعة التخزين | How much oil the store can hold, as a number greater than 0. | كمية الزيت التي يتسع لها المخزن، رقم أكبر من 0. |
| `storageConditions` | Storage conditions | ظروف التخزين | How the oil is kept: tanks (steel or other), temperature, light and air. | كيف يُحفظ الزيت: الخزانات (ستانلس أو غيرها)، والحرارة، والضوء، والتهوية. |
| `certificationDetails` | Quality certifications | شهادات الجودة | (optional) The names of the store's quality certificates, for example "ISO 22000, HACCP". Attach their PDFs in the next field. | (اختيارية) أسماء شهادات الجودة للمخزن، مثل "ISO 22000، HACCP". أرفق ملفاتها في الحقل التالي. |
| `certificateFiles` | Quality certificate files | ملفات شهادات الجودة | (optional) The PDF of each certificate named above, up to 10 files of 5 MB each. Anyone who reviews the profile opens them from here. | (اختيارية) ملف PDF لكل شهادة مذكورة أعلاه، حتى 10 ملفات بحجم 5 ميغابايت للملف. من يراجع الملف الشخصي يفتحها من هنا. |

- [ ] `storageCapacity`: Storage capacity / سعة التخزين
- [ ] `storageConditions`: Storage conditions / ظروف التخزين
- [ ] `certificationDetails`: Quality certifications / شهادات الجودة
- [ ] `certificateFiles`: Quality certificate files / ملفات شهادات الجودة

## Exporter / المصدّر

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `exportLicenseDetails` | Export license | رخصة التصدير | The licence number, the authority that issued it and its end date. | رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |
| `destinationMarkets` | Destination markets | أسواق الوجهة | The markets the company exports to, one or more from the list (Jordan, Gulf states, Europe, North America, Other). | الأسواق التي تصدّر إليها الشركة، واحد أو أكثر من القائمة (الأردن، دول الخليج، أوروبا، أمريكا الشمالية، أخرى). |
| `destinationMarketsOther` | Other markets | أسواق أخرى | (only with "Other") The other countries or regions, for example "Turkey, Malaysia". Up to 255 characters. | (فقط مع "أخرى") الدول أو المناطق الأخرى، مثل "تركيا، ماليزيا". حتى 255 حرفًا. |

- [ ] `exportLicenseDetails`: Export license / رخصة التصدير
- [ ] `destinationMarkets`: Destination markets / أسواق الوجهة
- [ ] `destinationMarketsOther`: Other markets / أسواق أخرى

## Importer / المستورد

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `importLicenseDetails` | Import license | رخصة الاستيراد | The licence number, the authority and the country that issued it, and its end date. | رقم الرخصة والجهة والدولة التي أصدرتها وتاريخ انتهائها. |
| `distributionDetails` | Distribution | التوزيع | Where the oil goes after import: the cities or countries and the kind of shops it is sold to. | أين يذهب الزيت بعد الاستيراد: المدن أو الدول ونوع المحلات التي يُباع لها. |

- [ ] `importLicenseDetails`: Import license / رخصة الاستيراد
- [ ] `distributionDetails`: Distribution / التوزيع

## Retailer / البائع

| API key | Label in the app (English) | الاسم في الموقع (عربي) | What to write | ماذا يُكتب |
| --- | --- | --- | --- | --- |
| `retailLicenseDetails` | Retail license | رخصة البيع | The licence number, the authority that issued it and its end date. | رقم الرخصة والجهة التي أصدرتها وتاريخ انتهائها. |
| `businessType` | Business type | نوع النشاط | One from the list (Supermarket, Grocery, Specialty store, Online shop, Wholesaler, Other). | واحد من القائمة (سوبرماركت، بقالة، متجر متخصص، متجر إلكتروني، تاجر جملة، أخرى). |
| `businessTypeOther` | Other business type | نوع نشاط آخر | (only with "Other") What the business is, for example "Farmers market stall". Up to 255 characters. | (فقط مع "أخرى") ما هو النشاط، مثل "بسطة في سوق المزارعين". حتى 255 حرفًا. |

- [ ] `retailLicenseDetails`: Retail license / رخصة البيع
- [ ] `businessType`: Business type / نوع النشاط
- [ ] `businessTypeOther`: Other business type / نوع نشاط آخر
