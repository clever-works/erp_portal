/** More of the phrase book in ar.ts (2026-12-29): texts that were still English in the Arabic portal. Same rules: exact English → Arabic. */
export const AR_MORE: Record<string, string> = {
  // ---------- Dates ----------
  "January": "يناير", "February": "فبراير", "March": "مارس", "April": "أبريل", "June": "يونيو", "July": "يوليو", "August": "أغسطس",
  "September": "سبتمبر", "October": "أكتوبر", "November": "نوفمبر", "December": "ديسمبر",
  "Sun": "أحد", "Mon": "اثنين", "Tue": "ثلاثاء", "Wed": "أربعاء", "Thu": "خميس", "Fri": "جمعة", "Sat": "سبت",
  "Expires today": "ينتهي اليوم", "Just now": "الآن", "Week": "أسبوع", "Year": "سنة",

  // ---------- Page descriptions ----------
  "Who is in today, with check-in times, hours, overtime (OT) and history. Open By site to see each site's crew against the 7:00 AM shift.": "من حضر اليوم مع أوقات الحضور والساعات والعمل الإضافي والسجل. افتح حسب الموقع لرؤية طاقم كل موقع مقابل وردية 7:00 صباحًا.",
  "All site workers: their details, documents, skills and the site they are on.": "جميع عمال المواقع: بياناتهم ومستنداتهم ومهاراتهم والموقع الذي يعملون فيه.",
  "Temporary workers on site, paid a day rate with no overtime. Each payment needs the manager's approval, then Admin's.": "عمال مؤقتون في الموقع بأجر يومي دون عمل إضافي. تحتاج كل دفعة إلى موافقة المدير ثم المسؤول.",
  "Everything on your record, and your reporting line.": "كل ما في سجلك، ومن تتبع له.",
  "Your workspace, all in one place.": "مساحة عملك في مكان واحد.",

  // ---------- Settings ----------
  "Organization name": "اسم المؤسسة", "Work week": "أسبوع العمل", "Working hours": "ساعات العمل", "Theme": "المظهر",
  "Saturday – Thursday (Friday off)": "السبت – الخميس (الجمعة إجازة)", "Standard work days. Friday is the weekly day off.": "أيام العمل الرسمية. الجمعة هي يوم الراحة الأسبوعي.",
  "Standard working hours for all employees. Time worked beyond this (check-out minus check-in) counts as overtime (OT).": "ساعات العمل الرسمية لجميع الموظفين. ما يزيد عليها (من الحضور إلى الانصراف) يُحتسب عملًا إضافيًا.",
  "Holiday": "العطلة", "Ramadan": "رمضان", "until": "حتى", "No public holidays set for": "لا توجد عطل رسمية محددة لعام", "Add Ramadan dates for": "إضافة تواريخ رمضان لعام",
  "Muslim employees work": "يعمل الموظفون المسلمون",
  "hours a day (Saudi labour law). Attendance and late marks use these start times. Employees marked Non-Muslim in their details keep normal hours.": "ساعات يوميًا (نظام العمل السعودي). يعتمد الحضور والتأخير على أوقات البدء هذه. أما الموظفون المسجلون كغير مسلمين فتبقى ساعاتهم كالمعتاد.",
  "Give every holiday a name.": "اكتب اسمًا لكل عطلة.", "Each end date must be on or after its start date.": "يجب أن يكون تاريخ الانتهاء في يوم البداية أو بعده.", "Holiday calendar saved": "تم حفظ تقويم العطل",

  // ---------- Departments ----------
  "Departments overview": "نظرة على الأقسام", "Search departments": "بحث الأقسام", "Search departments…": "بحث الأقسام…", "Team size": "حجم الفريق",
  "Enter a department name.": "أدخل اسم القسم.", "e.g. Sales": "مثال: المبيعات",

  // ---------- Employee documents ----------
  "renew these now": "جدّدها الآن", "renew now": "جدّد الآن", "early reminder: start the renewal": "تذكير مبكر: ابدأ التجديد", "Document": "المستند", "Number": "الرقم",
  "Choose the employee.": "اختر الموظف.", "Type the name of the document.": "اكتب اسم المستند.", "Enter the document number.": "أدخل رقم المستند.", "Choose the expiry date.": "اختر تاريخ الانتهاء.",
  "Please choose a file under 1 MB (PDF or image).": "اختر ملفًا أقل من 1 ميجابايت (PDF أو صورة).", "Use a PDF or an image file.": "استخدم ملف PDF أو صورة.",
  "We'll flag it automatically before it expires.": "سننبهك تلقائيًا قبل انتهائه.",

  // ---------- Finance, payroll and reports ----------
  "Salaries": "الرواتب", "Claims": "المطالبات", "Bill": "الفاتورة", "all caught up": "لا يوجد شيء معلق", "Labour (SAR)": "العمالة (ريال)", "Claims (SAR)": "المطالبات (ريال)",
  "Materials (SAR)": "المواد (ريال)", "Total (SAR)": "الإجمالي (ريال)", "Quoted (SAR)": "العرض (ريال)", "Spent (SAR)": "المصروف (ريال)", "Remaining (SAR)": "المتبقي (ريال)", "Profit": "ربح", "Loss": "خسارة",
  "Each whole job so far: what the client was quoted, what has been spent (labour, claims and materials) and what is left. Remaining below zero is a loss.": "كل مشروع حتى الآن: قيمة العرض للعميل، وما صُرف (العمالة والمطالبات والمواد)، والمتبقي. المتبقي تحت الصفر يعني خسارة.",
  "everyone has been paid": "دُفع للجميع", "salary sent to the bank": "أُرسل الراتب إلى البنك", "Workers": "العمال",

  // ---------- Attendance ----------
  "Office staff at work": "موظفو المكتب في العمل", "In after start + 15 min": "الحضور بعد البداية بأكثر من 15 دقيقة", "Not on a site (office)": "ليس في موقع (المكتب)", "OT": "إضافي", "Day": "اليوم", "Time": "الوقت",

  // ---------- Add employee ----------
  "Add a team member": "إضافة عضو للفريق",
  "All the fields from the Employee Detail sheet. Only name, mobile and basic salary are required.": "كل حقول نموذج بيانات الموظف. المطلوب فقط: الاسم والجوال والراتب الأساسي.",
  "All the fields from the Employee Detail sheet except salary and bank, which Admin fills in. Only name and mobile are required.": "كل حقول نموذج بيانات الموظف عدا الراتب والبنك اللذين يعبئهما المسؤول. المطلوب فقط: الاسم والجوال.",
  "Opens the Admin portal with full access: employees, payroll, projects and the final approval of every request. Managers can be set to report to them.": "يفتح بوابة المسؤول بصلاحية كاملة: الموظفون والرواتب والمشاريع والموافقة النهائية على كل طلب. ويمكن أن يتبع له المديرون.",
  "Opens the Manager portal: their team, projects, crew, skills and tools, and first approval of the team's leave, letters and claims.": "يفتح بوابة المدير: فريقه والمشاريع والطواقم والمهارات والأدوات، والموافقة الأولى على إجازات الفريق وخطاباته ومطالباته.",
  "Opens the site worker portal on their phone: check-in, leave, claims and payslips. Their requests go to the approving manager below first.": "يفتح بوابة عامل الموقع على هاتفه: الحضور والإجازات والمطالبات وقسائم الرواتب. تذهب طلباته أولًا إلى المدير المعتمد أدناه.",
  "Pick Admin, Manager or Site worker to give this person a portal sign-in.": "اختر مسؤول أو مدير أو عامل موقع لمنح هذا الشخص دخولًا للبوابة.",
  "Religion (for Ramadan hours)": "الديانة (لساعات رمضان)", "Muslim": "مسلم", "Non-Muslim": "غير مسلم", "Other allowances (SAR)": "بدلات أخرى (ريال)", "Gross Salary": "إجمالي الراتب",
  "Enter the employee's name.": "أدخل اسم الموظف.", "Use a Saudi mobile number, e.g. 05X XXX XXXX or +966 5X XXX XXXX.": "استخدم رقم جوال سعوديًا، مثل 05X XXX XXXX أو ‎+966 5X XXX XXXX.",
  "Extension should be 2–6 digits.": "التحويلة من رقمين إلى 6 أرقام.", "Enter the basic salary.": "أدخل الراتب الأساسي.", "A Saudi IBAN is SA followed by 22 digits.": "الآيبان السعودي هو SA يتبعه 22 رقمًا.",
  "e.g. Kamar": "مثال: قمر", "e.g. Indian": "مثال: هندي", "e.g. Diploma in Electrical": "مثال: دبلوم كهرباء", "e.g. Al Malaz, Riyadh": "مثال: الملز، الرياض", "Site or office": "الموقع أو المكتب",
  "e.g. CC-110 Site works": "مثال: CC-110 أعمال الموقع", "As on the Iqama": "كما في الإقامة", "25% of basic": "25% من الأساسي", "10% of basic": "10% من الأساسي", "e.g. 5000": "مثال: 5000", "e.g. 2145": "مثال: 2145",
  "Enter the dependent's name.": "أدخل اسم التابع.", "Relation": "صلة القرابة", "Dependent": "التابع", "Edit dependent": "تعديل التابع", "Spouse / Children / Parents": "الزوج / الأبناء / الوالدان",

  // ---------- Contract workers ----------
  "Search contract workers": "بحث عمال العقود", "Search name, Iqama, project or manager…": "ابحث بالاسم أو الإقامة أو المشروع أو المدير…", "Filter by project": "تصفية حسب المشروع", "Filter payments": "تصفية الدفعات",
  "Temporary workers on site. Add one with Add contract worker; pay them with Request payment.": "عمال مؤقتون في الموقع. أضف عاملًا من زر إضافة عامل عقد، وادفع له من زر طلب دفعة.",
  "Who each manager has added, and the project they work on. Managers add and pay them; you give the final payment approval.": "من أضافه كل مدير والمشروع الذي يعمل عليه. يضيفهم المديرون ويطلبون دفعاتهم، وأنت تعطي الموافقة النهائية.",
  "No contract workers match these filters.": "لا يوجد عمال عقود مطابقون.", "No contract workers yet.": "لا يوجد عمال عقود بعد.", "No payments are waiting for you.": "لا توجد دفعات بانتظارك.", "No payments match this filter.": "لا توجد دفعات مطابقة.",
  "Enter the worker's name.": "أدخل اسم العامل.", "Enter a mobile number.": "أدخل رقم الجوال.", "An Iqama ID has 10 digits.": "رقم الإقامة مكون من 10 أرقام.", "Enter the per-day salary.": "أدخل الأجر اليومي.",
  "Pick a period: the end date can't be before the start date.": "اختر الفترة: لا يمكن أن يكون تاريخ النهاية قبل البداية.", "No days marked present for these dates. Mark attendance first.": "لا توجد أيام حضور مسجلة لهذه التواريخ. سجّل الحضور أولًا.",
  "A temporary worker on site. They are paid a per-day rate, with no overtime, and have no portal sign-in.": "عامل مؤقت في الموقع بأجر يومي دون عمل إضافي، وليس له دخول للبوابة.",

  // ---------- Top bar ----------
  "unread": "غير مقروء", "Announcement": "إعلان",

  // ---------- Worker leave, claims and reports ----------
  "Annual": "سنوية", "Sick": "مرضية", "Emergency": "طارئة", "Unpaid": "بدون راتب", "No days picked yet": "لم تُختر أيام بعد", "Tap the first day, then the last day": "اضغط اليوم الأول ثم اليوم الأخير",
  "Sick leave can be for past days. It will be marked as a late submission.": "يمكن أن تكون الإجازة المرضية لأيام سابقة. ستُسجل كتقديم متأخر.",
  "Pick days from today on. Only sick leave can be for past days.": "اختر أيامًا من اليوم فصاعدًا. الإجازة المرضية فقط يمكن أن تكون لأيام سابقة.",
  "Medical certificate or document (optional)": "شهادة طبية أو مستند (اختياري)", "e.g. Fever, saw a doctor": "مثال: حمى وراجعت الطبيب", "e.g. Family visit": "مثال: زيارة عائلية",
  "Pick the first day off on the calendar.": "اختر أول يوم إجازة من التقويم.", "Pick your first day off on the calendar.": "اختر أول يوم من إجازتك من التقويم.",
  "Only sick leave can be for past dates. Other leave must start today or later.": "الإجازة المرضية فقط يمكن أن تكون لتواريخ سابقة. يجب أن تبدأ الإجازات الأخرى اليوم أو بعده.",
  "Those dates fall on a Friday or public holiday, so there are no leave days to take.": "هذه التواريخ يوم جمعة أو عطلة رسمية، فلا توجد أيام إجازة لاحتسابها.",
  "You already have a leave request covering some of these days.": "لديك بالفعل طلب إجازة يشمل بعض هذه الأيام.",
  "Add a short reason so the office knows why.": "أضف سببًا قصيرًا ليعرف المكتب.", "Add a short reason so your manager knows why.": "أضف سببًا قصيرًا ليعرف مديرك.",
  "Please attach a file under 1 MB (PDF or image).": "أرفق ملفًا أقل من 1 ميجابايت (PDF أو صورة).", "Attach a PDF or an image file.": "أرفق ملف PDF أو صورة.", "Could not read that file. Try again.": "تعذرت قراءة الملف. حاول مرة أخرى.",
  "You are not on a site. Please call the office.": "أنت لست في موقع. يرجى الاتصال بالمكتب.", "Say what happened in a few words.": "اذكر ما حدث ببضع كلمات.", "e.g. Ladder on level 3 is broken": "مثال: السلم في الطابق 3 مكسور",
  "That file is too big. Take a new photo.": "الملف كبير جدًا. التقط صورة جديدة.", "Could not read the photo. Try again.": "تعذرت قراءة الصورة. حاول مرة أخرى.", "Take a photo of the bill.": "التقط صورة للفاتورة.",
  "Take a photo of the bill": "التقط صورة للفاتورة", "Reading photo…": "جارٍ قراءة الصورة…", "Enter the amount on the bill.": "أدخل المبلغ في الفاتورة.", "Say what you bought.": "اذكر ما اشتريته.", "e.g. Fuel for the pickup": "مثال: وقود للبيك أب",

  // ---------- Messages ----------
  "Some changes could not be saved to the database": "تعذر حفظ بعض التغييرات في قاعدة البيانات", "Add a skill": "إضافة مهارة", "Enter the skill name.": "أدخل اسم المهارة.", "That skill is already on the list.": "هذه المهارة موجودة في القائمة.",
  "Write the message.": "اكتب الرسالة.", "Enter the city.": "أدخل المدينة.", "Check out now? You can't check in again today.": "تسجيل الانصراف الآن؟ لا يمكنك تسجيل الحضور مرة أخرى اليوم.",
  "Could not load data from the database. Check your connection and try again.": "تعذر تحميل البيانات. تحقق من الاتصال وحاول مرة أخرى.", "This login has no portal access yet. Ask Admin to set it up.": "هذا الحساب ليس له دخول للبوابة بعد. اطلب من المسؤول إعداده.",
};
