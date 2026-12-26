'use strict';
const STORAGE_KEY = 'uot_dentistry_full_portal_v10';
    const MAX_FILE_BYTES = 512 * 1024; // Local demo storage budget per file
    const STORAGE_LIMIT = 4 * 1024 * 1024;
    let storageFailed = false;

    const UNION_DEPARTMENTS = [
      'قسم التصوير',
      'اللجنة الأكاديمية والبحث العلمي',
      'لجنة العيادات التعليمية',
      'اللجنة الإعلامية',
      'اللجنة الرياضية والاجتماعية',
      'لجنة الخدمات وشؤون الطلبة',
      'المكتب التنفيذي',
    ];

    const STUDY_YEARS = ['السنة الأولى', 'السنة الثانية', 'السنة الثالثة', 'السنة الرابعة', 'السنة الخامسة', 'الامتياز'];

    const INITIAL_CODES = [
      {
        code: 'UOT-ADM-1001',
        roleType: 'admin',
        department: 'المكتب التنفيذي',
        assignedTo: 'أدمن المكتب التنفيذي',
        status: 'used',
        usedBy: 'أدمن المكتب التنفيذي',
      },
      {
        code: 'UOT-PHO-2001',
        roleType: 'member',
        department: 'قسم التصوير',
        assignedTo: 'عضو قسم التصوير',
        status: 'used',
        usedBy: 'عضو قسم التصوير',
      },
      {
        code: 'UOT-ACA-2002',
        roleType: 'member',
        department: 'اللجنة الأكاديمية والبحث العلمي',
        assignedTo: 'عضو اللجنة الأكاديمية',
        status: 'used',
        usedBy: 'عضو اللجنة الأكاديمية',
      },
      {
        code: 'UOT-NEW-3001',
        roleType: 'member',
        department: 'قسم التصوير',
        assignedTo: 'عضو جديد — قسم التصوير',
        status: 'available',
        usedBy: '',
      },
    ];

    const INITIAL_MEMBERS = [
      {
        id: 'mem-admin',
        code: 'UOT-ADM-1001',
        firstName: 'أدمن',
        lastName: 'المكتب التنفيذي',
        name: 'أدمن المكتب التنفيذي',
        password: '1234',
        roleTitle: 'رئيس اللجنة التنفيذية',
        department: 'المكتب التنفيذي',
        year: 'السنة الخامسة',
        avatar: '',
        stars: 5,
        bio: 'الإشراف على تنسيق اللجان الطلابية ومتابعة تذاكر الطلبة مع عمادة كلية طب وجراحة الفم والأسنان.',
        achievements: 'تنظيم اليوم العلمي لسرطان الفم • إطلاق بوابة اتحاد طلبة طب الأسنان',
        roleType: 'admin',
        canReplyTickets: true,
        canViewAllChats: true,
      },
      {
        id: 'mem-photo',
        code: 'UOT-PHO-2001',
        firstName: 'عضو',
        lastName: 'قسم التصوير',
        name: 'عضو قسم التصوير',
        password: '1234',
        roleTitle: 'مصور ومنتج محتوى',
        department: 'قسم التصوير',
        year: 'السنة الرابعة',
        avatar: '',
        stars: 4,
        bio: 'توثيق الفعاليات والأيام العلمية والمعارض الطبية داخل كلية طب وجراحة الفم والأسنان بجامعة طرابلس.',
        achievements: 'التغطية البصرية للأسبوع العالمي للتوعية • توثيق يوم جراحة الفم والفكين',
        roleType: 'member',
        canReplyTickets: false,
        canViewAllChats: false,
      },
      {
        id: 'mem-acad',
        code: 'UOT-ACA-2002',
        firstName: 'عضو',
        lastName: 'اللجنة الأكاديمية',
        name: 'عضو اللجنة الأكاديمية',
        password: '1234',
        roleTitle: 'منسق المراجعات والورش',
        department: 'اللجنة الأكاديمية والبحث العلمي',
        year: 'السنة الثالثة',
        avatar: '',
        stars: 5,
        bio: 'تنظيم جلسات المراجعة وتوفير الملخصات والأدلة الإرشادية لطلبة سنوات النقل.',
        achievements: 'تجميع أرشيف ملخصات المقررات الأساسية • تنسيق ورشة البحث العلمي',
        roleType: 'member',
        canReplyTickets: true,
        canViewAllChats: false,
      },
    ];

    const INITIAL_POSTS = [
      {
        id: 'post-1',
        authorId: 'mem-admin',
        authorName: 'أدمن المكتب التنفيذي',
        authorBadge: 'عضو',
        authorRole: 'المكتب التنفيذي',
        category: 'منشورات رسمية',
        timeLabel: '8 ديسمبر 2026',
        content: 'نظّم قسم البحوث والاستشارات والتدريب بالكلية اليوم العلمي لسرطان الفم بحضور أعضاء هيئة التدريس والطلبة، حيث نوقشت أحدث بروتوكولات الفحص المبكر والتشخيص السريري لآفات الفم.',
        image: 'assets/campus_hero.jpg',
        likes: 48,
        comments: [
          { id: 'cm-1', author: 'عضو اللجنة الأكاديمية', badge: 'عضو', text: 'تم أرشفة ملخصات اليوم العلمي لتكون متاحة لطلبة السنوات السريرية.', time: 'منذ ساعتين' },
        ],
      },
      {
        id: 'post-2',
        authorId: 'mem-photo',
        authorName: 'عضو قسم التصوير',
        authorBadge: 'عضو',
        authorRole: 'قسم التصوير',
        category: 'منشورات عامة',
        timeLabel: '8 ديسمبر 2026',
        content: 'اختتام فعاليات اليوم العلمي لقسم طب وأمراض وجراحة الفم والفكين بكلية طب وجراحة الفم والأسنان، بمشاركة طلبة السنوات السريرية والدراسات العليا وعرض حالات جراحية متقدمة.',
        image: '',
        likes: 37,
        comments: [],
      },
      {
        id: 'post-3',
        authorId: 'mem-admin',
        authorName: 'أدمن المكتب التنفيذي',
        authorBadge: 'عضو',
        authorRole: 'المكتب التنفيذي',
        category: 'منشورات رسمية',
        timeLabel: '8 ديسمبر 2026',
        content: 'إقامة ورشة عمل متخصصة حول معايير الاعتماد المؤسسي لمؤسسات التعليم العالي (الإصدار الرابع – 2023) ومقارنتها بإصدار 2016، دعماً لجهود الكلية في ضمان الجودة والاعتماد الأكاديمي. شاركونا رأيكم في الموعد الأنسب للجلسة التوعوية القادمة:',
        image: '',
        likes: 29,
        poll: {
          options: [
            { id: 'opt-1', text: 'الأحد — الساعة 10:00 صباحاً', votes: 24 },
            { id: 'opt-2', text: 'الثلاثاء — الساعة 12:30 ظهراً', votes: 41 },
            { id: 'opt-3', text: 'الخميس — الساعة 11:00 صباحاً', votes: 15 },
          ],
          voters: {},
        },
        comments: [],
      },
      {
        id: 'post-4',
        authorId: 'mem-acad',
        authorName: 'عضو اللجنة الأكاديمية',
        authorBadge: 'عضو',
        authorRole: 'اللجنة الأكاديمية والبحث العلمي',
        category: 'منشورات عامة',
        timeLabel: '12 نوفمبر 2026',
        content: 'ضمن فعاليات الأسبوع العالمي للتوعية بمقاومة مضادات الميكروبات، شارك طلبة الكلية في حملة توعوية داخل العيادات التعليمية المركزية للتأكيد على الوصف الرشيد للمضادات الحيوية في طب الأسنان.',
        image: '',
        likes: 64,
        comments: [],
      },
    ];

    const INITIAL_PRIVATE_CHATS = [
      {
        id: 'pchat-demo-1',
        participants: [
          { id: 'stu-demo-1', name: 'طالب — السنة الرابعة', roleLabel: 'طالب' },
          { id: 'mem-photo', name: 'عضو قسم التصوير', roleLabel: 'عضو' },
        ],
        unreadBy: ['mem-photo'],
        messages: [
          { id: 'pm-1', senderId: 'stu-demo-1', senderName: 'طالب — السنة الرابعة', role: 'طالب', text: 'مرحباً، متى تنزل صور تغطية اليوم العلمي لقسم جراحة الفم والفكين؟', time: 'اليوم — 11:05 ص' },
        ],
      },
    ];

    const INITIAL_TICKETS = [
      {
        id: 'tkt-1',
        code: 'TKT-4021',
        studentName: 'طالب — السنة الرابعة',
        studentId: '20220418',
        subject: 'توزيع حالات التدريب السريري في عيادة العلاج التحفظي',
        body: 'نرجو توضيح جدول توزيع الكراسي الصباحية لطلبة السنة الرابعة خلال الأسبوع القادم.',
        attachmentName: '',
        attachmentSize: '',
        attachmentData: '',
        attachmentIsImage: false,
        time: 'اليوم — 11:20 ص',
        status: 'مفتوحة',
        reply: '',
        repliedBy: '',
      },
      {
        id: 'tkt-2',
        code: 'TKT-4018',
        studentName: 'طالبة — السنة الثالثة',
        studentId: '20230195',
        subject: 'تعارض موعد محاضرة الاستعاضة مع المعمل العملي',
        body: 'يوجد تعارض زمني يوم الثلاثاء بين محاضرة الاستعاضة السنية المتحركة وموعد معمل المجموعة (ب).',
        attachmentName: '',
        attachmentSize: '',
        attachmentData: '',
        attachmentIsImage: false,
        time: 'أمس — 2:45 م',
        status: 'تم الإصلاح',
        reply: 'تم التنسيق مع قسم الاستعاضة الصناعية وتعديل موعد معمل المجموعة (ب) إلى الساعة 12:30 ظهراً.',
        repliedBy: 'أدمن المكتب التنفيذي',
      },
    ];

    const INITIAL_DIRECT_MAIL = [
      {
        id: 'dm-1',
        toMemberId: 'mem-photo',
        fromName: 'أدمن المكتب التنفيذي',
        subject: 'تغطية صور العيادات التعليمية',
        body: 'مرحباً، يرجى تجهيز صور التغطية الخاصة بعيادات جراحة الفم والفكين لنشرها في الصفحة الرئيسية.',
        time: 'اليوم — 10:15 ص',
        unread: true,
      },
      {
        id: 'dm-2',
        toMemberId: 'mem-admin',
        fromName: 'عضو قسم التصوير',
        subject: 'تجهيز ملف الصور',
        body: 'تم فرز الصور وجاهزة للنشر متى ما اعتمدتم النص الرسمي للإعلان.',
        time: 'اليوم — 10:40 ص',
        unread: true,
      },
    ];

    const INITIAL_CHATS = {
      'شات الاتحاد': [
        { id: 'c1', sender: 'أدمن المكتب التنفيذي', role: 'أدمن', text: 'أهلاً بالجميع في الشات العام لاتحاد طلبة كلية طب الأسنان.', time: '09:00 ص' },
        { id: 'c2', sender: 'عضو اللجنة الأكاديمية', role: 'عضو', text: 'تم تحديث جدول المراجعات لطلبة السنوات الأولى والثانية.', time: '09:20 ص' },
      ],
      'قسم التصوير': [
        { id: 'c3', sender: 'عضو قسم التصوير', role: 'عضو', text: 'تم تجهيز الكاميرات والإضاءة لتغطية اليوم العلمي القادم في المدرج الرئيسي.', time: '10:05 ص' },
      ],
      'اللجنة الأكاديمية والبحث العلمي': [
        { id: 'c4', sender: 'عضو اللجنة الأكاديمية', role: 'عضو', text: 'مراجعة ملخصات التشريح الوصفي للأسنان اكتملت وجاهزة للنشر.', time: '11:10 ص' },
      ],
      'لجنة العيادات التعليمية': [],
      'اللجنة الإعلامية': [],
      'اللجنة الرياضية والاجتماعية': [],
      'لجنة الخدمات وشؤون الطلبة': [],
      'المكتب التنفيذي': [],
    };

    const CLINICAL_DEPARTMENTS = [
      'العلاج التحفظي وعلاج الجذور',
      'علاج وجراحة اللثة',
      'الاستعاضة الصناعية',
      'طب وجراحة الفم والفكين',
      'التقويم وطب أسنان الأطفال',
    ];

    const INITIAL_MOTM = {
      memberId: 'mem-photo',
      monthLabel: 'ديسمبر 2026',
      reason: 'للتميز في التغطية الإعلامية والتوثيق البصري للأيام العلمية وفعاليات الكلية.',
    };

    const INITIAL_CLINICAL_CASES = [
      {
        id: 'case-1',
        type: 'متاحة للتسليم',
        department: 'العلاج التحفظي وعلاج الجذور',
        title: 'حالة حشوة تجميلية Class II (ضرس علوي)',
        details: 'مريض ملتزم بالمواعيد الصباحية أيام الاثنين والأربعاء في العيادات التعليمية المركزية.',
        year: 'السنة الرابعة',
        posterId: 'mem-acad',
        posterName: 'عضو اللجنة الأكاديمية',
        status: 'متاحة',
        time: 'اليوم — 10:30 ص',
      },
      {
        id: 'case-2',
        type: 'مطلوب حالة',
        department: 'علاج وجراحة اللثة',
        title: 'مطلوب حالة تنظيف عميق (Scaling & Root Planing)',
        details: 'مطلوبة لاستكمال متطلبات عيادة اللثة للسنة الخامسة — الفترة الصباحية.',
        year: 'السنة الخامسة',
        posterId: 'mem-photo',
        posterName: 'عضو قسم التصوير',
        status: 'متاحة',
        time: 'أمس — 1:15 م',
      },
      {
        id: 'case-3',
        type: 'متاحة للتسليم',
        department: 'الاستعاضة الصناعية',
        title: 'حالة طقم جزئي متحرك (Partial Denture)',
        details: 'فحص مبدئي مكتمل في عيادة التشخيص ومناسب لطلبة السنة الرابعة أو الخامسة.',
        year: 'السنة الخامسة',
        posterId: 'mem-admin',
        posterName: 'أدمن المكتب التنفيذي',
        status: 'تم الاستلام',
        time: 'منذ يومين',
      },
    ];

    const INITIAL_EVENTS = [
      {
        id: 'evt-1',
        day: '22',
        month: 'ديسمبر',
        title: 'ورشة الفحص السريري والتشخيص المبكر لآفات الفم',
        department: 'قسم البحوث والاستشارات والتدريب',
        location: 'المدرج الرئيسي — كلية طب الأسنان',
        time: '10:00 صباحاً',
        reminded: false,
      },
      {
        id: 'evt-2',
        day: '25',
        month: 'ديسمبر',
        title: 'يوم تطبيقي في جراحة الفم والفكين للسنوات السريرية',
        department: 'قسم طب وأمراض وجراحة الفم والفكين',
        location: 'العيادات التعليمية المركزية',
        time: '11:30 صباحاً',
        reminded: false,
      },
      {
        id: 'evt-3',
        day: '29',
        month: 'ديسمبر',
        title: 'جلسة تعريفية بمعايير الاعتماد المؤسسي (الإصدار الرابع)',
        department: 'قسم الجودة وتقييم الأداء',
        location: 'قاعة الاجتماعات — الفرناج',
        time: '09:30 صباحاً',
        reminded: false,
      },
    ];

    const INITIAL_NOTIFICATIONS = [
      {
        id: 'ntf-1',
        title: 'تعيين عضو الشهر — ديسمبر 2026',
        body: 'تم تكريم عضو قسم التصوير كعضو الشهر لتميزه في التغطية البصرية للأيام العلمية.',
        time: 'اليوم',
        unread: true,
      },
      {
        id: 'ntf-2',
        title: 'استطلاع رأي جديد في المنشورات الرسمية',
        body: 'شارك برأيك في موعد الجلسة التوعوية القادمة لمعايير الاعتماد المؤسسي.',
        time: 'منذ ساعتين',
        unread: true,
      },
    ];

    const PROPOSAL_THRESHOLD = 50;

    const INITIAL_PROPOSALS = [
      {
        id: 'prop-1',
        title: 'تمديد ساعات التدريب السريري في العيادات التعليمية المركزية',
        category: 'العيادات التعليمية',
        details: 'نقترح فتح فترة مسائية إضافية يومي الاثنين والأربعاء لطلبة السنتين الرابعة والخامسة لتخفيف الازدحام على كراسي العلاج التحفظي.',
        authorName: 'طالب — السنة الخامسة',
        time: 'اليوم — 09:40 ص',
        votes: 46,
        voters: [],
        status: 'قيد التصويت', // 'قيد التصويت' | 'رُفع للعمادة' | 'تم التنفيذ'
        unionNote: '',
      },
      {
        id: 'prop-2',
        title: 'توفير خزائن شخصية إضافية لحفظ أدوات الطلبة داخل المبنى',
        category: 'المرافق والمدرجات',
        details: 'تركيب خزائن آمنة بالقرب من المعامل والعيادات لتسهيل حفظ حقائب وأدوات الطب السريري بين المحاضرات.',
        authorName: 'طالبة — السنة الرابعة',
        time: 'منذ يومين',
        votes: 68,
        voters: [],
        status: 'رُفع للعمادة',
        unionNote: 'تجاوز المقترح 50 صوتاً وتم رفعه رسمياً لعمادة الكلية وإدارة الشؤون الإدارية للدراسة.',
      },
      {
        id: 'prop-3',
        title: 'تنظيم جولة تعريفية بالأقسام العلمية الخمسة لطلبة السنة الأولى',
        category: 'الأنشطة الطلابية',
        details: 'يوم إرشادي للتعريف بأقسام الكلية ونظام الساعات والعيادات التعليمية في بداية كل عام جامعي.',
        authorName: 'عضو اللجنة الأكاديمية',
        time: 'الأسبوع الماضي',
        votes: 82,
        voters: [],
        status: 'تم التنفيذ',
        unionNote: 'تم اعتماد المقترح وتنفيذه بنجاح بالتعاون مع مكتب خدمة المجتمع واللجنة الأكاديمية.',
      },
    ];

    const INITIAL_ACTIVITIES = [
      {
        id: 'act-1',
        userId: 'mem-admin',
        title: 'الإشراف على اليوم العلمي لسرطان الفم',
        category: 'تنظيم أيام علمية',
        hours: 8,
        date: '8 ديسمبر 2026',
        role: 'منظّم رئيسي',
      },
      {
        id: 'act-2',
        userId: 'mem-admin',
        title: 'ورشة معايير الاعتماد المؤسسي (الإصدار الرابع)',
        category: 'مشاركة علمية',
        hours: 4,
        date: '8 ديسمبر 2026',
        role: 'ممثل الاتحاد',
      },
      {
        id: 'act-3',
        userId: 'mem-photo',
        title: 'التغطية البصرية للأسبوع العالمي للتوعية بمقاومة مضادات الميكروبات',
        category: 'تغطية إعلامية',
        hours: 6,
        date: '12 نوفمبر 2026',
        role: 'مصور رسمي',
      },
      {
        id: 'act-4',
        userId: 'mem-photo',
        title: 'توثيق اليوم العلمي لقسم جراحة الفم والفكين',
        category: 'تغطية إعلامية',
        hours: 5,
        date: '8 ديسمبر 2026',
        role: 'مصور ومونتاج',
      },
      {
        id: 'act-5',
        userId: 'mem-acad',
        title: 'حملة التوعية بالاستخدام الرشيد للمضادات الحيوية بالعيادات',
        category: 'عمل تطوعي',
        hours: 6,
        date: '12 نوفمبر 2026',
        role: 'منسق حملة',
      },
    ];

    let pendingPostImageData = '';
    let pendingTicketFile = null; // { name, sizeStr, dataUrl, isImage }
    let composerPollEnabled = false;
    let clinicalFilterDept = 'الكل';

    let state = {
      currentUser: null, // null (guest) | { roleType: 'student', id, name, studentId } | member object
      codes: JSON.parse(JSON.stringify(INITIAL_CODES)),
      members: JSON.parse(JSON.stringify(INITIAL_MEMBERS)),
      students: [],
      posts: JSON.parse(JSON.stringify(INITIAL_POSTS)),
      tickets: JSON.parse(JSON.stringify(INITIAL_TICKETS)),
      directMail: JSON.parse(JSON.stringify(INITIAL_DIRECT_MAIL)),
      chats: JSON.parse(JSON.stringify(INITIAL_CHATS)),
      privateChats: JSON.parse(JSON.stringify(INITIAL_PRIVATE_CHATS)),
      memberOfMonth: JSON.parse(JSON.stringify(INITIAL_MOTM)),
      clinicalCases: JSON.parse(JSON.stringify(INITIAL_CLINICAL_CASES)),
      events: JSON.parse(JSON.stringify(INITIAL_EVENTS)),
      notifications: JSON.parse(JSON.stringify(INITIAL_NOTIFICATIONS)),
      proposals: JSON.parse(JSON.stringify(INITIAL_PROPOSALS)),
      activities: JSON.parse(JSON.stringify(INITIAL_ACTIVITIES)),
      likedPosts: [],
      likesByUser: {},
      openComments: {},
      feedCategory: 'الكل',
      feedSearch: '',
      activeBottomTab: 'home',
      inboxSubTab: 'tickets', // 'tickets' | 'direct' | 'compose'
      chatMode: 'groups', // 'groups' | 'direct'
      activeChatRoom: 'شات الاتحاد',
      activeDirectChatId: '',
      darkMode: false,
      accountAuthTab: 'memberCode', // 'memberCode' | 'student'
      memberAuthStep: 'code', // 'code' | 'register' | 'password'
      pendingCodeObj: null,
      pendingLoginMember: null,
      adminSectionTab: 'codes', // 'codes' | 'members'
    };
