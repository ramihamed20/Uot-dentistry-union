'use strict';
/* ---------------- Account View (Guest Auth / Student Profile / Member Fixed Form / Admin Panel) ---------------- */
    function renderAccountView() {
      syncCurrentUser();
      const container = document.getElementById('accountContentArea');

      if (!state.currentUser) {
        // STEP 2A: New Member Registration Page (after entering valid unused Admin Code & clicking موافق)
        if (state.accountAuthTab === 'memberCode' && state.memberAuthStep === 'register' && state.pendingCodeObj) {
          const cObj = state.pendingCodeObj;
          container.innerHTML = `
            <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-4 page-enter-left">
              <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <button id="backToCodeStepBtn" type="button" class="inline-flex items-center gap-1 text-xs font-bold text-brand-900 bg-brand-50 hover:bg-brand-100 px-3 py-1.5 rounded-xl transition">
                  <i data-lucide="arrow-right" class="w-4 h-4"></i>
                  <span>رجوع</span>
                </button>
                <span class="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-brand-100 text-brand-900">${escapeHtml(cObj.code)}</span>
              </div>

              <div class="text-center space-y-1">
                <h2 class="text-base sm:text-lg font-extrabold text-brand-900">استكمال بيانات حساب العضو</h2>
                <p class="text-xs text-slate-500 font-semibold">أدخل بياناتك لإتمام التسجيل — نوع الصلاحية: <strong>${cObj.roleType === 'admin' ? 'عضو + أدمن' : 'عضو اتحاد'}</strong></p>
              </div>

              <form id="memberStep2RegisterForm" class="space-y-3.5">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">الاسم الأول *</label>
                    <input id="regFirstName" type="text" required placeholder="اكتب اسمك الأول" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">اللقب *</label>
                    <input id="regLastName" type="text" required placeholder="اكتب لقبك" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                  </div>
                </div>
                <div class="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 bg-brand-50 border border-slate-200 rounded-xl px-3 py-2">
                  <i data-lucide="lock" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>ملاحظة: لا يمكن تغيير الاسم الأول أو اللقب بعد التسجيل إلا عن طريق الأدمن.</span>
                </div>

                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">كلمة السر *</label>
                  <input id="regPassword" type="password" required minlength="4" placeholder="أدخل كلمة سر قوية (4 أحرف على الأقل)" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">تحت أي فريق / قسم *</label>
                    <select id="regTeamSelect" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900">
                      ${UNION_DEPARTMENTS.map((d) => `<option value="${escapeHtml(d)}" ${cObj.department === d ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('')}
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">السنة الدراسية *</label>
                    <select id="regYearSelect" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900">
                      ${STUDY_YEARS.map((y) => `<option value="${escapeHtml(y)}">${escapeHtml(y)}</option>`).join('')}
                    </select>
                  </div>
                </div>

                <div id="regStep2Error" class="hidden text-xs font-bold text-brand-900 bg-brand-100 rounded-xl p-2.5 text-center"></div>

                <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white font-bold text-sm py-3 rounded-xl transition active:scale-95">
                  تسجيل الدخول وإنشاء الحساب
                </button>
              </form>
            </div>`;

          document.getElementById('backToCodeStepBtn').addEventListener('click', () => {
            state.memberAuthStep = 'code';
            state.pendingCodeObj = null;
            renderAccountView();
          });

          document.getElementById('memberStep2RegisterForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const firstName = document.getElementById('regFirstName').value.trim();
            const lastName = document.getElementById('regLastName').value.trim();
            const password = document.getElementById('regPassword').value.trim();
            const department = document.getElementById('regTeamSelect').value;
            const year = document.getElementById('regYearSelect').value;
            const errEl = document.getElementById('regStep2Error');

            if (!firstName || !lastName || password.length < 4) {
              errEl.textContent = 'يرجى إدخال الاسم الأول واللقب وكلمة سر لا تقل عن 4 أحرف.';
              errEl.classList.remove('hidden');
              return;
            }

            const fullName = `${firstName} ${lastName}`;
            const liveCode = state.codes.find((c) => c.code === cObj.code);
            if (!liveCode || liveCode.status === 'used') {
              errEl.textContent = 'هذا الكود لم يعد متاحاً.';
              errEl.classList.remove('hidden');
              return;
            }

            liveCode.status = 'used';
            liveCode.usedBy = fullName;
            liveCode.department = department;

            const newMember = {
              id: 'mem-' + Date.now(),
              code: liveCode.code,
              firstName,
              lastName,
              name: fullName,
              password,
              roleTitle: `عضو ${department}`,
              department,
              year,
              avatar: '',
              stars: liveCode.roleType === 'admin' ? 5 : 4,
              bio: '',
              achievements: '',
              roleType: liveCode.roleType,
              canReplyTickets: liveCode.roleType === 'admin',
              canViewAllChats: liveCode.roleType === 'admin',
            };

            state.members.unshift(newMember);
            state.currentUser = { ...newMember };
            state.memberAuthStep = 'code';
            state.pendingCodeObj = null;
            saveState();
            refreshAllViews();
            showToast(`تم إنشاء حسابك وتسجيل الدخول في ${department}`);
          });

          if (window.lucide) lucide.createIcons();
          return;
        }

        // STEP 2B: Returning Member Password Page (after entering an already-activated code & clicking موافق)
        if (state.accountAuthTab === 'memberCode' && state.memberAuthStep === 'password' && state.pendingLoginMember) {
          const m = state.pendingLoginMember;
          container.innerHTML = `
            <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-4 page-enter-left">
              <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <button id="backToCodeFromPwdBtn" type="button" class="inline-flex items-center gap-1 text-xs font-bold text-brand-900 bg-brand-50 hover:bg-brand-100 px-3 py-1.5 rounded-xl transition">
                  <i data-lucide="arrow-right" class="w-4 h-4"></i>
                  <span>رجوع</span>
                </button>
                <span class="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-brand-100 text-brand-900">${escapeHtml(m.code)}</span>
              </div>

              <div class="text-center space-y-1">
                <h2 class="text-base sm:text-lg font-extrabold text-brand-900">مرحباً، ${escapeHtml(m.name)}</h2>
                <p class="text-xs text-slate-500 font-semibold">${escapeHtml(m.department)} • أدخل كلمة السر لتسجيل الدخول</p>
              </div>

              <form id="memberStep2PasswordForm" class="space-y-3.5">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">كلمة السر *</label>
                  <input id="loginMemberPassword" type="password" required placeholder="أدخل كلمة السر" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                </div>
                <div id="pwdStep2Error" class="hidden text-xs font-bold text-brand-900 bg-brand-100 rounded-xl p-2.5 text-center"></div>
                <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white font-bold text-sm py-3 rounded-xl transition active:scale-95">
                  تسجيل الدخول
                </button>
                ${
                  ['UOT-ADM-1001', 'UOT-PHO-2001', 'UOT-ACA-2002'].includes(m.code)
                    ? `<div class="text-[11px] text-slate-500 font-semibold text-center">كلمة سر الحساب التجريبي: <span class="font-mono font-extrabold text-brand-900">1234</span></div>`
                    : ''
                }
              </form>
            </div>`;

          document.getElementById('backToCodeFromPwdBtn').addEventListener('click', () => {
            state.memberAuthStep = 'code';
            state.pendingLoginMember = null;
            renderAccountView();
          });

          document.getElementById('memberStep2PasswordForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const pwd = document.getElementById('loginMemberPassword').value.trim();
            const errEl = document.getElementById('pwdStep2Error');
            if (!m.password || pwd !== m.password) {
              errEl.textContent = 'كلمة السر غير صحيحة، يرجى المحاولة مرة أخرى.';
              errEl.classList.remove('hidden');
              return;
            }
            state.currentUser = { ...m };
            state.memberAuthStep = 'code';
            state.pendingLoginMember = null;
            saveState();
            refreshAllViews();
            showToast(`تم تسجيل الدخول — ${m.name}`);
          });

          if (window.lucide) lucide.createIcons();
          return;
        }

        // STEP 1: Code Entry (Member) or Student Account
        const tab = state.accountAuthTab;
        container.innerHTML = `
          <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-5 page-enter-fade">
            <div class="text-center space-y-2">
              <div class="logo-surface w-14 h-14 mx-auto rounded-2xl bg-white border border-slate-200 p-1.5">
                <img src="assets/uot_logo.png" alt="شعار جامعة طرابلس" class="w-full h-full object-contain" />
              </div>
              <h2 class="text-lg font-extrabold text-brand-900">تسجيل الدخول وإنشاء الحساب</h2>
              <p class="text-xs text-slate-500 font-semibold">لأعضاء الاتحاد (بالكود الصادر من لوحة الأدمن) — أو للطلاب (بالاسم ورقم القيد)</p>
            </div>

            <div class="grid grid-cols-2 gap-1.5 bg-brand-50 p-1 rounded-xl">
              <button type="button" data-auth-tab="memberCode" class="py-2 rounded-lg text-xs font-extrabold transition ${tab === 'memberCode' ? 'bg-brand-900 text-white' : 'text-brand-900'}">كود عضو / أدمن</button>
              <button type="button" data-auth-tab="student" class="py-2 rounded-lg text-xs font-extrabold transition ${tab === 'student' ? 'bg-brand-900 text-white' : 'text-brand-900'}">حساب طالب</button>
            </div>

            <!-- 1. Member / Admin Code Step 1 -->
            <form id="codeVerifyStep1Form" class="space-y-3.5 ${tab === 'memberCode' ? '' : 'hidden'}">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">أدخل الكود الصادر من لوحة الأدمن *</label>
                <input id="step1CodeInput" type="text" required placeholder="مثال: UOT-NEW-3001" class="w-full px-3.5 py-3 font-mono text-center bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900 uppercase" />
              </div>
              <div id="codeStep1Error" class="hidden text-xs font-bold text-brand-900 bg-brand-100 rounded-xl p-2.5 text-center"></div>
              <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white font-bold text-sm py-3 rounded-xl transition active:scale-95">موافق</button>

              <div class="pt-3 border-t border-slate-100 space-y-2">
                <div class="text-[11px] text-slate-500 font-bold text-center">أكواد جاهزة للتجربة:</div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button type="button" data-fill-code="UOT-NEW-3001" class="quick-fill-btn bg-brand-50 hover:bg-brand-100 border border-slate-200 text-brand-900 text-[11px] font-bold py-2 px-2.5 rounded-xl">كود جديد (<span class="font-mono">UOT-NEW-3001</span>)</button>
                  <button type="button" data-quick-code="UOT-ADM-1001" class="quick-code-btn bg-brand-50 hover:bg-brand-100 border border-slate-200 text-brand-900 text-[11px] font-bold py-2 px-2.5 rounded-xl">تجربة حساب أدمن (<span class="font-mono">1001</span>)</button>
                  <button type="button" data-quick-code="UOT-PHO-2001" class="quick-code-btn bg-brand-50 hover:bg-brand-100 border border-slate-200 text-brand-900 text-[11px] font-bold py-2 px-2.5 rounded-xl">تجربة حساب تصوير (<span class="font-mono">2001</span>)</button>
                </div>
              </div>
            </form>

            <!-- 2. Student Registration / Login (Full Name + Student ID) -->
            <form id="studentAuthForm" class="space-y-3 ${tab === 'student' ? '' : 'hidden'}">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل للطالب *</label>
                <input id="stuNameInput" type="text" required placeholder="اكتب اسمك الكامل" class="w-full px-3.5 py-2.5 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">رقم القيد الجامعي *</label>
                <input id="stuIdInput" type="text" required placeholder="مثال: 20240182" class="w-full px-3.5 py-2.5 font-mono bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
              </div>
              <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white font-bold text-sm py-3 rounded-xl transition active:scale-95">إنشاء / دخول بحساب طالب</button>
            </form>
          </div>`;

        container.querySelectorAll('[data-auth-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.accountAuthTab = btn.dataset.authTab;
            state.memberAuthStep = 'code';
            state.pendingCodeObj = null;
            state.pendingLoginMember = null;
            renderAccountView();
          });
        });

        container.querySelectorAll('.quick-fill-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const inp = document.getElementById('step1CodeInput');
            if (inp) {
              inp.value = btn.dataset.fillCode;
              inp.focus();
            }
          });
        });

        container.querySelectorAll('.quick-code-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const member = state.members.find((m) => m.code === btn.dataset.quickCode);
            if (member) {
              state.pendingLoginMember = { ...member };
              state.memberAuthStep = 'password';
              renderAccountView();
            }
          });
        });

        document.getElementById('codeVerifyStep1Form').addEventListener('submit', (e) => {
          e.preventDefault();
          const code = document.getElementById('step1CodeInput').value.trim().toUpperCase();
          const errEl = document.getElementById('codeStep1Error');
          errEl.classList.add('hidden');

          // Check if unused code issued from Admin Panel -> Open Page 2 (Registration)
          const unused = state.codes.find((c) => c.code.toUpperCase() === code && c.status === 'available');
          if (unused) {
            state.pendingCodeObj = { ...unused };
            state.memberAuthStep = 'register';
            renderAccountView();
            return;
          }

          // Check if already activated member -> Open Page 2 (Password Login)
          const member = state.members.find((m) => m.code.toUpperCase() === code);
          if (member) {
            state.pendingLoginMember = { ...member };
            state.memberAuthStep = 'password';
            renderAccountView();
            return;
          }

          errEl.textContent = 'الكود غير صحيح أو غير صادر من لوحة الأدمن.';
          errEl.classList.remove('hidden');
        });

        document.getElementById('studentAuthForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = document.getElementById('stuNameInput').value.trim();
          const studentId = document.getElementById('stuIdInput').value.trim();
          if (!name || !studentId) return;
          let stu = state.students.find((s) => s.studentId === studentId);
          if (!stu) {
            stu = { id: 'stu-' + Date.now(), name, studentId, roleType: 'student' };
            state.students.unshift(stu);
          } else {
            stu.name = name;
          }
          state.currentUser = { ...stu };
          saveState();
          refreshAllViews();
          showToast(`أهلاً بك ${name} (حساب طالب)`);
        });

        if (window.lucide) lucide.createIcons();
        return;
      }

      // Logged in as STUDENT
      if (state.currentUser.roleType === 'student') {
        container.innerHTML = `
          <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-4">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="w-12 h-12 rounded-2xl bg-brand-900 text-white flex items-center justify-center font-extrabold">${escapeHtml(state.currentUser.name.slice(0, 2))}</div>
                <div>
                  <div class="flex items-center gap-1.5">
                    <h2 class="text-base font-extrabold text-brand-900">${escapeHtml(state.currentUser.name)}</h2>
                    <span class="text-[10px] font-extrabold bg-brand-100 text-brand-900 px-2 py-0.5 rounded-full">طالب</span>
                  </div>
                  <div class="text-xs font-mono text-slate-500 font-bold">رقم القيد: ${escapeHtml(state.currentUser.studentId)}</div>
                </div>
              </div>
              <div class="flex items-center gap-1.5">
                <button id="openStuTranscriptBtn" type="button" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95">سجل الأنشطة</button>
                <button id="accLogoutBtn" type="button" class="bg-brand-50 hover:bg-brand-100 text-brand-900 text-xs font-bold px-3 py-2 rounded-xl">خروج</button>
              </div>
            </div>
            <div class="bg-brand-50 rounded-xl p-3 text-xs text-slate-600 leading-relaxed">
              صلاحياتك الحالية: تصفح منشورات الكلية، الإعجاب، كتابة التعليقات، وفتح تذاكر جديدة في تبويب <strong>البريد</strong>.
            </div>
          </div>`;
        document.getElementById('accLogoutBtn').addEventListener('click', logoutUser);
        document.getElementById('openStuTranscriptBtn').addEventListener('click', () => openActivityTranscriptModal(state.currentUser));
        return;
      }

      // Logged in as MEMBER or ADMIN (Fixed Member Profile Form + 5 Stars + Bio/Achievements + Optional Admin Panel)
      const u = state.currentUser;
      const initials = u.name.trim().slice(0, 2);

      container.innerHTML = `
        <!-- Member Profile Summary + Fixed Editable Form -->
        <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-5">
          <div class="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div class="flex items-center gap-3.5 min-w-0">
              <label class="relative w-16 h-16 rounded-2xl bg-brand-900 text-white flex items-center justify-center font-extrabold text-lg shrink-0 overflow-hidden cursor-pointer border border-slate-200">
                ${u.avatar ? `<img src="${safeImage(u.avatar)}" alt="صورة العضو" class="w-full h-full object-cover" />` : `<span>${escapeHtml(initials)}</span>`}
                <span class="absolute bottom-0 inset-x-0 bg-brand-950/70 text-[9px] text-white text-center py-0.5">تغيير</span>
                <input id="memberAvatarInput" type="file" accept="image/*" class="hidden" />
              </label>
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h2 class="text-base font-extrabold text-brand-900 truncate">${escapeHtml(u.name)}</h2>
                  <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-brand-900 text-white">${u.roleType === 'admin' ? 'عضو • أدمن' : 'عضو'}</span>
                </div>
                <div class="text-xs text-slate-600 font-bold truncate">${escapeHtml(u.roleTitle || 'عضو')} — ${escapeHtml(u.department)} • ${escapeHtml(u.year)}</div>
                <div class="flex items-center gap-2">
                  ${renderStarsHtml(u.stars)}
                  <span class="text-[11px] font-bold text-slate-500">(${u.stars}/5)</span>
                </div>
              </div>
            </div>
            <div class="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
              <button id="openMyDigitalCardBtn" type="button" class="inline-flex items-center gap-1 bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95">
                <i data-lucide="credit-card" class="w-3.5 h-3.5"></i>
                <span>بطاقتي</span>
              </button>
              <button id="openMyTranscriptBtn" type="button" class="inline-flex items-center gap-1 bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95">
                <i data-lucide="award" class="w-3.5 h-3.5"></i>
                <span>سجلي</span>
              </button>
              <button id="accLogoutBtn" type="button" class="bg-brand-50 hover:bg-brand-100 text-brand-900 text-xs font-bold px-3 py-2 rounded-xl transition">خروج</button>
            </div>
          </div>

          <!-- Fixed Member Profile Form -->
          <form id="memberProfileForm" class="space-y-3">
            <div class="text-xs font-extrabold text-brand-900">ملف العضو والسيرة الذاتية (فورم ثابت قابل للتعديل)</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1">
                  <span>الاسم الكامل</span>
                  <span class="inline-flex items-center gap-1 text-[10px] text-slate-400"><i data-lucide="lock" class="w-3 h-3"></i> بواسطة الأدمن فقط</span>
                </label>
                <input id="profName" type="text" disabled value="${escapeHtml(u.name)}" class="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-500 cursor-not-allowed" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">الصفة</label>
                <input id="profRoleTitle" type="text" required value="${escapeHtml(u.roleTitle || '')}" placeholder="مثال: مصور / مقرر" class="w-full px-3 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">السنة الدراسية</label>
                <select id="profYear" class="w-full px-3 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl">
                  ${STUDY_YEARS.map((y) => `<option ${u.year === y ? 'selected' : ''}>${y}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">القسم بالاتحاد</label>
                <input type="text" disabled value="${escapeHtml(u.department)}" class="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded-xl text-slate-500" />
              </div>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">السيرة الذاتية</label>
              <textarea maxlength="4000" id="profBio" rows="2" placeholder="نبذة مختصرة عنك ودورك في الاتحاد..." class="w-full px-3 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900">${escapeHtml(u.bio || '')}</textarea>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">الإنجازات والأنشطة</label>
              <textarea maxlength="4000" id="profAchievements" rows="2" placeholder="اذكر إنجازاتك ومساهماتك في الكلية..." class="w-full px-3 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900">${escapeHtml(u.achievements || '')}</textarea>
            </div>
            <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold py-2.5 rounded-xl transition active:scale-95">حفظ بيانات الملف الشخصي</button>
          </form>
        </div>

        ${isAdmin() ? renderAdminPanelHtml() : ''}
      `;

      document.getElementById('accLogoutBtn').addEventListener('click', logoutUser);
      const cardBtn = document.getElementById('openMyDigitalCardBtn');
      if (cardBtn) cardBtn.addEventListener('click', () => openDigitalCardModal(u));
      const trBtn = document.getElementById('openMyTranscriptBtn');
      if (trBtn) trBtn.addEventListener('click', () => openActivityTranscriptModal(u));

      document.getElementById('memberAvatarInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!acceptedImage(file)) { showToast('اختر صورة مدعومة بحجم 512 KB أو أقل'); e.target.value = ''; return; }
        readDataUrl(file, data => {
          if (state.currentUser?.id !== u.id) return;
          const m = state.members.find(x => x.id === u.id);
          if (m) {
            m.avatar = data;
            saveState();
            refreshAllViews();
            showToast('تم تحديث صورة الحساب');
          }
        });
      });

      document.getElementById('memberProfileForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const m = state.members.find((x) => x.id === u.id);
        if (!m) return;
        // Name is locked after registration and can only be edited via Admin Panel
        m.roleTitle = document.getElementById('profRoleTitle').value.trim();
        m.year = document.getElementById('profYear').value;
        m.bio = document.getElementById('profBio').value.trim();
        m.achievements = document.getElementById('profAchievements').value.trim();
        state.currentUser = { ...m };
        saveState();
        refreshAllViews();
        showToast('تم حفظ بيانات ملف العضو بنجاح');
      });

      if (isAdmin()) attachAdminPanelListeners();
      if (window.lucide) lucide.createIcons();
    }

    function logoutUser() {
      state.currentUser = null;
      pendingPostImageData = '';
      pendingTicketFile = null;
      composerPollEnabled = false;
      document.getElementById('postComposerCard').innerHTML = '';
      state.openComments = {};
      state.activeDirectChatId = '';
      state.activeBottomTab = 'account';
      state.memberAuthStep = 'code';
      state.pendingCodeObj = null;
      state.pendingLoginMember = null;
      saveState();
      refreshAllViews();
      showToast('تم تسجيل الخروج');
    }

    /* ---------------- Admin Panel (Codes + Roles + Ticket Reply + All Chats + Stars) ---------------- */
    function renderAdminPanelHtml() {
      const showCodes = state.adminSectionTab === 'codes';
      return `
        <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-4">
          <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-brand-900 text-white flex items-center justify-center shrink-0"><i data-lucide="shield" class="w-4 h-4"></i></div>
              <div>
                <h3 class="text-sm sm:text-base font-extrabold text-brand-900">لوحة الأدمن</h3>
                <p class="text-[11px] text-slate-500 font-semibold">توليد الأكواد، التقييم بالنجوم، ومنح صلاحيات الرد والشات</p>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-1.5 bg-brand-50 p-1 rounded-xl">
            <button id="adminTabCodes" type="button" class="py-2 rounded-lg text-xs font-extrabold transition ${showCodes ? 'bg-brand-900 text-white' : 'text-brand-900'}">أكواد الأعضاء (${state.codes.length})</button>
            <button id="adminTabMembers" type="button" class="py-2 rounded-lg text-xs font-extrabold transition ${!showCodes ? 'bg-brand-900 text-white' : 'text-brand-900'}">الأعضاء والصلاحيات (${state.members.length})</button>
          </div>

          ${
            showCodes
              ? `
                <form id="generateCodeForm" class="bg-brand-50 rounded-2xl p-3.5 border border-slate-200/80 space-y-2.5">
                  <div class="text-xs font-extrabold text-brand-900">إنشاء كود جديد لطالب للانضمام كعضو</div>
                  <input id="newCodeNote" type="text" placeholder="اسم الطالب أو ملاحظة (اختياري)" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl" />
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select id="newCodeDept" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl">
                      ${UNION_DEPARTMENTS.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
                    </select>
                    <select id="newCodeRoleType" class="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl">
                      <option value="member">نوع الحساب: عضو</option>
                      <option value="admin">نوع الحساب: عضو + أدمن</option>
                    </select>
                  </div>
                  <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold py-2.5 rounded-xl transition">إنشاء ونسخ كود جديد</button>
                </form>

                <div id="adminCodesList" class="space-y-2">
                  ${state.codes
                    .map(
                      (c) => `
                      <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200/90 bg-white">
                        <div class="space-y-0.5 min-w-0">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="font-mono text-xs font-extrabold text-brand-900">${escapeHtml(c.code)}</span>
                            <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${c.roleType === 'admin' ? 'bg-brand-900 text-white' : 'bg-brand-100 text-brand-900'}">${c.roleType === 'admin' ? 'أدمن' : 'عضو'}</span>
                            <span class="text-[10px] font-bold text-slate-500">${escapeHtml(c.department)}</span>
                          </div>
                          <div class="text-[11px] text-slate-500">${c.status === 'used' ? `مفعّل: ${escapeHtml(c.usedBy)}` : `متاح — ${escapeHtml(c.assignedTo || '')}`}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button type="button" data-copy-code="${escapeHtml(c.code)}" class="text-xs font-bold bg-brand-50 hover:bg-brand-100 text-brand-900 px-2.5 py-1.5 rounded-lg">نسخ</button>
                          ${c.status === 'available' ? `<button type="button" data-del-code="${escapeHtml(c.code)}" class="text-xs font-bold bg-slate-100 text-slate-600 px-2.5 py-1.5 rounded-lg">حذف</button>` : ''}
                        </div>
                      </div>`
                    )
                    .join('')}
                </div>
              `
              : `
                <div id="adminMembersList" class="space-y-2.5">
                  ${state.members
                    .map((m) => {
                      const isSelf = m.id === state.currentUser.id;
                      return `
                        <div class="p-3.5 rounded-xl border border-slate-200/90 bg-white space-y-2.5">
                          <div class="flex items-center justify-between gap-2">
                            <div>
                              <div class="text-xs sm:text-sm font-extrabold text-brand-900">${escapeHtml(m.name)} <span class="text-[10px] font-mono text-slate-400">(${escapeHtml(m.code)})</span></div>
                              <div class="text-[11px] text-slate-500 font-semibold">${escapeHtml(m.department)} • ${escapeHtml(m.year)}</div>
                            </div>
                            <div class="flex items-center gap-1">
                              <span class="text-[11px] font-bold text-slate-500">النجوم:</span>
                              <select data-set-stars="${escapeHtml(m.id)}" class="text-xs font-bold bg-brand-50 border border-slate-200 rounded-lg px-2 py-1">
                                ${[5, 4, 3, 2, 1].map((s) => `<option value="${s}" ${Number(m.stars) === s ? 'selected' : ''}>${s} ★</option>`).join('')}
                              </select>
                            </div>
                          </div>

                          <div class="flex flex-wrap items-center gap-1.5 pt-1">
                            <button type="button" data-admin-view-profile="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200">
                              عرض الملف
                            </button>
                            <button type="button" data-admin-transcript="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200">
                              سجل الأنشطة
                            </button>
                            <button type="button" data-set-motm="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${state.memberOfMonth && state.memberOfMonth.memberId === m.id ? 'bg-brand-900 text-white' : 'bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200'}">
                              ${state.memberOfMonth && state.memberOfMonth.memberId === m.id ? 'عضو الشهر ★' : 'تعيين عضو الشهر'}
                            </button>
                            <button type="button" data-edit-member-name="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200">
                              تعديل الاسم
                            </button>
                            ${
                              isSelf
                                ? `<span class="text-[11px] text-slate-400 font-bold px-1">حسابك الحالي (صلاحيات أدمن كاملة)</span>`
                                : `
                                  <button type="button" data-toggle-admin="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${m.roleType === 'admin' ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 border border-slate-200'}">
                                    ${m.roleType === 'admin' ? 'أدمن ✓' : 'منح صلاحية أدمن'}
                                  </button>
                                  <button type="button" data-toggle-reply="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${m.canReplyTickets ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 border border-slate-200'}">
                                    ${m.canReplyTickets ? 'رد التذاكر ✓' : 'منح رد التذاكر'}
                                  </button>
                                  <button type="button" data-toggle-chats="${escapeHtml(m.id)}" class="text-[11px] font-bold px-2.5 py-1.5 rounded-lg ${m.canViewAllChats ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 border border-slate-200'}">
                                    ${m.canViewAllChats ? 'كل الشاتات ✓' : 'منح كل الشاتات'}
                                  </button>`
                            }
                          </div>
                        </div>`;
                    })
                    .join('')}
                </div>
              `
          }
        </div>`;
    }

    function attachAdminPanelListeners() {
      document.getElementById('adminTabCodes').addEventListener('click', () => {
        state.adminSectionTab = 'codes';
        renderAccountView();
      });
      document.getElementById('adminTabMembers').addEventListener('click', () => {
        state.adminSectionTab = 'members';
        renderAccountView();
      });

      const genForm = document.getElementById('generateCodeForm');
      if (genForm) {
        genForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const assignedTo = document.getElementById('newCodeNote').value.trim() || 'عضو جديد';
          const department = document.getElementById('newCodeDept').value;
          const roleType = document.getElementById('newCodeRoleType').value;
          const code = generateUniqueCode(roleType);
          state.codes.unshift({ code, roleType, department, assignedTo, status: 'available', usedBy: '' });
          saveState();
          renderAccountView();
          copyText(code);
          showToast(`تم إنشاء ونسخ الكود: ${code}`);
        });
      }

      const codesList = document.getElementById('adminCodesList');
      if (codesList) {
        codesList.addEventListener('click', (e) => {
          const cp = e.target.closest('[data-copy-code]');
          if (cp) {
            copyText(cp.dataset.copyCode);
            showToast(`تم نسخ الكود ${cp.dataset.copyCode}`);
            return;
          }
          const dl = e.target.closest('[data-del-code]');
          if (dl) {
            state.codes = state.codes.filter((c) => c.code !== dl.dataset.delCode);
            saveState();
            renderAccountView();
            showToast('تم حذف الكود');
          }
        });
      }

      const membersList = document.getElementById('adminMembersList');
      if (membersList) {
        membersList.addEventListener('change', (e) => {
          const sel = e.target.closest('[data-set-stars]');
          if (!sel) return;
          const m = state.members.find((x) => x.id === sel.dataset.setStars);
          if (m) {
            m.stars = Number(sel.value);
            saveState();
            renderAccountView();
            showToast(`تم تحديث تقييم ${m.name} إلى ${m.stars} نجوم`);
          }
        });

        membersList.addEventListener('click', (e) => {
          const viewProfBtn = e.target.closest('[data-admin-view-profile]');
          if (viewProfBtn) {
            openMemberProfileModal(viewProfBtn.dataset.adminViewProfile);
            return;
          }
          const trAdminBtn = e.target.closest('[data-admin-transcript]');
          if (trAdminBtn) {
            const m = state.members.find((x) => x.id === trAdminBtn.dataset.adminTranscript);
            if (m) openActivityTranscriptModal(m);
            return;
          }
          const motmBtn = e.target.closest('[data-set-motm]');
          if (motmBtn) {
            const m = state.members.find((x) => x.id === motmBtn.dataset.setMotm);
            if (m) {
              openModal(
                'تعيين عضو الشهر',
                `<form id="setMotmForm" class="space-y-3">
                  <div class="text-xs font-extrabold text-brand-900">العضو المختار: ${escapeHtml(m.name)} (${escapeHtml(m.department)})</div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">الشهر *</label>
                    <input id="motmMonthInput" type="text" required value="${escapeHtml(state.memberOfMonth?.monthLabel || 'ديسمبر 2026')}" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
                  </div>
                  <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">سبب التكريم *</label>
                    <textarea id="motmReasonInput" rows="2" required placeholder="اذكر الإنجاز أو سبب التكريم..." class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">${escapeHtml(state.memberOfMonth?.memberId === m.id ? state.memberOfMonth.reason : '')}</textarea>
                  </div>
                  <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">اعتماد عضو الشهر</button>
                </form>`
              );
              document.getElementById('setMotmForm').addEventListener('submit', (ev) => {
                ev.preventDefault();
                const monthLabel = document.getElementById('motmMonthInput').value.trim();
                const reason = document.getElementById('motmReasonInput').value.trim();
                if (!monthLabel || !reason) return;
                state.memberOfMonth = { memberId: m.id, monthLabel, reason };
                pushNotification(`تعيين عضو الشهر — ${monthLabel}`, `تهانينا لـ ${m.name}: ${reason}`);
                saveState();
                closeModal();
                refreshAllViews();
                showToast(`تم تعيين ${m.name} كعضو الشهر`);
              });
            }
            return;
          }
          const editNameBtn = e.target.closest('[data-edit-member-name]');
          if (editNameBtn) {
            const m = state.members.find((x) => x.id === editNameBtn.dataset.editMemberName);
            if (m) {
              const parts = (m.name || '').trim().split(/\s+/);
              const curFirst = m.firstName || parts[0] || '';
              const curLast = m.lastName || parts.slice(1).join(' ') || '';
              openModal(
                'تعديل اسم العضو (صلاحية الأدمن)',
                `<form id="adminEditNameForm" class="space-y-3">
                  <div class="text-xs text-slate-500 font-semibold">الكود: <span class="font-mono font-bold text-brand-900">${escapeHtml(m.code)}</span></div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">الاسم الأول *</label>
                      <input id="adminEditFirst" type="text" required value="${escapeHtml(curFirst)}" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
                    </div>
                    <div>
                      <label class="block text-xs font-bold text-slate-700 mb-1">اللقب *</label>
                      <input id="adminEditLast" type="text" required value="${escapeHtml(curLast)}" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
                    </div>
                  </div>
                  <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">حفظ الاسم الجديد</button>
                </form>`
              );
              document.getElementById('adminEditNameForm').addEventListener('submit', (ev) => {
                ev.preventDefault();
                const fn = document.getElementById('adminEditFirst').value.trim();
                const ln = document.getElementById('adminEditLast').value.trim();
                if (!fn || !ln) return;
                m.firstName = fn;
                m.lastName = ln;
                m.name = `${fn} ${ln}`;
                const codeRec = state.codes.find((c) => c.code === m.code);
                if (codeRec) codeRec.usedBy = m.name;
                syncCurrentUser();
                saveState();
                closeModal();
                refreshAllViews();
                showToast(`تم تعديل اسم العضو إلى: ${m.name}`);
              });
            }
            return;
          }
          const admBtn = e.target.closest('[data-toggle-admin]');
          if (admBtn) {
            const m = state.members.find((x) => x.id === admBtn.dataset.toggleAdmin);
            if (m && isAdmin()) {
              if (m.id === state.currentUser.id || (m.roleType === 'admin' && state.members.filter(x => x.roleType === 'admin').length <= 1)) { showToast('لا يمكن إلغاء صلاحية مديرك الحالي أو آخر مدير'); return; }
              m.roleType = m.roleType === 'admin' ? 'member' : 'admin';
              if (m.roleType === 'admin') {
                m.canReplyTickets = true;
                m.canViewAllChats = true;
              } else {
                m.canReplyTickets = false;
                m.canViewAllChats = false;
              }
              saveState();
              renderAccountView();
              showToast(`تم تحديث صلاحية الأدمن لـ ${m.name}`);
            }
            return;
          }
          const repBtn = e.target.closest('[data-toggle-reply]');
          if (repBtn) {
            const m = state.members.find((x) => x.id === repBtn.dataset.toggleReply);
            if (m) {
              m.canReplyTickets = !m.canReplyTickets;
              saveState();
              renderAccountView();
              showToast(`تم تحديث صلاحية الرد على التذاكر لـ ${m.name}`);
            }
            return;
          }
          const chBtn = e.target.closest('[data-toggle-chats]');
          if (chBtn) {
            const m = state.members.find((x) => x.id === chBtn.dataset.toggleChats);
            if (m) {
              m.canViewAllChats = !m.canViewAllChats;
              saveState();
              renderAccountView();
              showToast(`تم تحديث صلاحية القروبات لـ ${m.name}`);
            }
          }
        });
      }
    }
