'use strict';
/* ---------------- Inbox View (Tickets + Member Private Mail + Local Attachments) ---------------- */
    function renderInboxView() {
      const container = document.getElementById('inboxContentArea');

      // Guest cannot submit or view private tickets
      if (!state.currentUser) {
        container.innerHTML = `
          <div class="bg-white rounded-2xl border border-slate-200/90 p-7 text-center space-y-3 shadow-sm">
            <div class="w-12 h-12 mx-auto rounded-2xl bg-brand-100 text-brand-900 flex items-center justify-center">
              <i data-lucide="mail" class="w-6 h-6"></i>
            </div>
            <h2 class="text-base font-extrabold text-brand-900">بريد وتذاكر الطلبة</h2>
            <p class="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
              لفتح تذكرة أو إرسال رسالة للاتحاد، يجب تسجيل الدخول بحساب <strong>طالب</strong> (بالاسم الكامل ورقم القيد) أو <strong>عضو</strong> من تبويب <strong>حسابي</strong>.
            </p>
          </div>`;
        if (window.lucide) lucide.createIcons();
        return;
      }

      const memberMode = isMemberOrAdmin();
      const canHandleTickets = canReplyToTickets();
      const myDirectMail = memberMode ? state.directMail.filter((d) => d.toMemberId === state.currentUser.id) : [];
      const unreadDirect = myDirectMail.filter((d) => d.unread).length;

      // Sub-tabs based on role
      const subTabs = memberMode
        ? [
            { id: 'tickets', label: canHandleTickets ? `تذاكر الطلبة (${state.tickets.length})` : 'تذاكر الطلبة' },
            { id: 'direct', label: `بريدي الخاص${unreadDirect ? ` (${unreadDirect})` : ''}` },
            { id: 'compose', label: 'إرسال تذكرة' },
          ]
        : [
            { id: 'compose', label: 'فتح تذكرة جديدة' },
            { id: 'tickets', label: 'تذاكري المرسلة' },
          ];

      if (!subTabs.some((t) => t.id === state.inboxSubTab)) {
        state.inboxSubTab = subTabs[0].id;
      }

      container.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-sm">
          <div class="grid ${subTabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 bg-brand-50 p-1 rounded-xl">
            ${subTabs
              .map(
                (t) => `
                <button type="button" data-inbox-sub="${escapeHtml(t.id)}" class="py-2 px-2 rounded-lg text-xs font-extrabold transition ${
                  state.inboxSubTab === t.id ? 'bg-brand-900 text-white' : 'text-brand-900'
                }">${t.label}</button>`
              )
              .join('')}
          </div>
        </div>
        <div id="inboxSubBody" class="space-y-3"></div>`;

      container.querySelectorAll('[data-inbox-sub]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.inboxSubTab = btn.dataset.inboxSub;
          renderInboxView();
        });
      });

      const body = document.getElementById('inboxSubBody');
      if (state.inboxSubTab === 'compose') renderTicketComposeForm(body);
      else if (state.inboxSubTab === 'direct') renderMemberDirectMail(body, myDirectMail);
      else renderTicketsList(body, canHandleTickets);

      if (window.lucide) lucide.createIcons();
    }

    function renderTicketComposeForm(body) {
      const defName = state.currentUser ? state.currentUser.name : '';
      const defId = state.currentUser && state.currentUser.studentId ? state.currentUser.studentId : '';

      body.innerHTML = `
        <form id="newTicketForm" class="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm space-y-3.5">
          <div class="text-sm font-extrabold text-brand-900">إرسال رسالة / تذكرة إلى بريد الاتحاد</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">اسم الطالب *</label>
              <input id="tktStudentName" type="text" required ${state.currentUser.roleType === 'student' ? 'readonly' : ''} value="${escapeHtml(defName)}" placeholder="الاسم الكامل" class="w-full px-3.5 py-2 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">رقم القيد *</label>
              <input id="tktStudentId" type="text" required ${state.currentUser.roleType === 'student' ? 'readonly' : ''} value="${escapeHtml(defId)}" placeholder="مثال: 20230145" class="w-full px-3.5 py-2 font-mono bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">الموضوع *</label>
            <input id="tktSubject" type="text" required placeholder="عنوان المشكلة أو الاستفسار..." class="w-full px-3.5 py-2 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">التفاصيل *</label>
            <textarea maxlength="4000" id="tktBody" rows="3" required placeholder="اشرح التفاصيل بوضوح..." class="w-full px-3.5 py-2 bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900"></textarea>
          </div>

          <!-- Attachment <= 10 MB -->
          <div class="space-y-1.5">
            <label class="block text-xs font-bold text-slate-700">إرفاق صورة أو PDF (حتى 512 KB في النسخة المحلية)</label>
            <label class="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-brand-50 hover:bg-brand-100 border border-dashed border-brand-900/30 rounded-xl cursor-pointer transition">
              <span class="flex items-center gap-2 text-xs font-bold text-brand-900">
                <i data-lucide="paperclip" class="w-4 h-4"></i>
                <span id="tktFileLabel">${pendingTicketFile ? `${escapeHtml(pendingTicketFile.name)} (${pendingTicketFile.sizeStr})` : 'اختر صورة أو PDF (حتى 512 KB)'}</span>
              </span>
              <input id="tktFileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" class="hidden" />
            </label>
            <div id="tktFileError" class="hidden text-xs font-bold text-brand-900 bg-brand-100 px-3 py-2 rounded-xl"></div>
          </div>

          <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white font-bold text-sm py-2.5 rounded-xl transition active:scale-95">
            إرسال إلى البريد
          </button>
        </form>`;

      document.getElementById('tktFileInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        const errEl = document.getElementById('tktFileError');
        errEl.classList.add('hidden');
        if (!file) return;

        pendingTicketFile = null;
        const label = document.getElementById('tktFileLabel');
        if (!acceptedImage(file) && !(file.type === 'application/pdf' && file.size <= MAX_FILE_BYTES)) {
          errEl.textContent = 'الملف غير مدعوم أو أكبر من 512 KB.';
          errEl.classList.remove('hidden');
          label.textContent = 'اختر ملفاً صالحاً';
          e.target.value = '';
          return;
        }
        const input = e.target, submit = document.querySelector('#newTicketForm button[type="submit"]');
        const owner = state.currentUser?.id;
        submit.disabled = true;
        readDataUrl(file, data => {
          if (!input.isConnected || state.currentUser?.id !== owner || input.files[0] !== file) return;
          pendingTicketFile = { name: file.name, sizeStr: Math.max(1, Math.round(file.size / 1024)) + ' KB', dataUrl: data, isImage: file.type.startsWith('image/') };
          label.textContent = file.name + ' (' + pendingTicketFile.sizeStr + ')';
          submit.disabled = false;
        }, () => { submit.disabled = false; errEl.textContent = 'تعذر قراءة الملف'; errEl.classList.remove('hidden'); });
      });

      document.getElementById('newTicketForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const studentName = state.currentUser.roleType === 'student' ? state.currentUser.name : document.getElementById('tktStudentName').value.trim();
        const studentId = state.currentUser.roleType === 'student' ? state.currentUser.studentId : document.getElementById('tktStudentId').value.trim();
        const subject = document.getElementById('tktSubject').value.trim();
        const bodyText = document.getElementById('tktBody').value.trim();
        if (!studentName || !studentId || !subject || !bodyText) return;

        const code = 'TKT-' + crypto.randomUUID().slice(0, 8).toUpperCase();
        state.tickets.unshift({
          id: 'tkt-' + Date.now(),
          code,
          ownerId: state.currentUser.id,
          studentName,
          studentId,
          subject,
          body: bodyText,
          attachmentName: pendingTicketFile ? pendingTicketFile.name : '',
          attachmentSize: pendingTicketFile ? pendingTicketFile.sizeStr : '',
          attachmentData: pendingTicketFile ? pendingTicketFile.dataUrl : '',
          attachmentIsImage: pendingTicketFile ? pendingTicketFile.isImage : false,
          time: 'الآن',
          status: 'مفتوحة',
          reply: '',
          repliedBy: '',
        });
        pendingTicketFile = null;
        state.inboxSubTab = 'tickets';
        saveState();
        renderBottomNav();
        renderInboxView();
        showToast(`تم إرسال التذكرة بنجاح (${code})`);
      });
    }

    function renderTicketsList(body, canHandleTickets) {
      const visibleTickets = canHandleTickets
        ? state.tickets
        : state.tickets.filter(t => t.ownerId === state.currentUser.id || (!t.ownerId && state.currentUser.roleType === 'student' && t.studentId === state.currentUser.studentId));

      if (!visibleTickets.length) {
        body.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs font-bold text-slate-500">لا توجد تذاكر حالياً.</div>`;
        return;
      }

      body.innerHTML = visibleTickets
        .map(
          (t) => `
          <article class="bg-white rounded-2xl border ${t.status === 'مفتوحة' ? 'border-brand-900/40' : 'border-slate-200/90'} p-4 shadow-sm space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-mono text-xs font-extrabold text-brand-900">${escapeHtml(t.code)}</span>
                  <span class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${t.status === 'مفتوحة' ? 'bg-brand-900 text-white' : 'bg-brand-100 text-brand-900'}">${escapeHtml(t.status)}</span>
                </div>
                <div class="text-xs font-extrabold text-brand-900">${escapeHtml(t.studentName)} <span class="font-mono text-slate-500">(${escapeHtml(t.studentId)})</span></div>
                <h3 class="font-extrabold text-brand-900 text-sm">${escapeHtml(t.subject)}</h3>
                <div class="text-[11px] text-slate-400 font-semibold">${escapeHtml(t.time)}</div>
              </div>

              ${
                canHandleTickets
                  ? `<div class="flex items-center gap-1.5 shrink-0">
                      ${
                        t.status !== 'تم الإصلاح'
                          ? `<button type="button" data-fix-tkt="${escapeHtml(t.id)}" class="text-xs font-bold bg-brand-900 hover:bg-brand-800 text-white px-3 py-1.5 rounded-xl transition">إصلاح / حل</button>`
                          : ''
                      }
                      <button type="button" data-open-reply="${escapeHtml(t.id)}" class="text-xs font-bold bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200 px-3 py-1.5 rounded-xl transition">الرد</button>
                    </div>`
                  : ''
              }
            </div>

            <p class="text-xs sm:text-sm text-slate-700 leading-relaxed bg-brand-50 rounded-xl p-3 border border-slate-100">${escapeHtml(t.body)}</p>

            ${
              t.attachmentName
                ? `<div class="bg-brand-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
                    <div class="flex items-center gap-2 text-xs font-bold text-brand-900">
                      <i data-lucide="paperclip" class="w-4 h-4 shrink-0"></i>
                      <span class="truncate">${escapeHtml(t.attachmentName)}</span>
                      <span class="text-[11px] text-slate-500 shrink-0">(${escapeHtml(t.attachmentSize)})</span>
                    </div>
                    ${safeImage(t.attachmentData) ? `<img src="${safeImage(t.attachmentData)}" alt="مرفق" class="max-h-48 rounded-lg object-cover border border-slate-200" />` : /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(t.attachmentData || '') ? `<a download="${escapeHtml(t.attachmentName)}" href="${escapeHtml(t.attachmentData)}" class="text-sm font-bold underline">تنزيل PDF</a>` : '<p class="text-xs">محتوى هذا المرفق غير محفوظ.</p>'}
                  </div>`
                : ''
            }

            ${
              t.reply
                ? `<div class="bg-brand-100/70 border border-brand-900/15 rounded-xl p-3 text-xs text-brand-900 space-y-1">
                    <div class="font-extrabold">رد الاتحاد (${escapeHtml(t.repliedBy || 'الإدارة')}):</div>
                    <p class="leading-relaxed">${escapeHtml(t.reply)}</p>
                  </div>`
                : ''
            }

            ${
              canHandleTickets
                ? `<form id="replyForm-${escapeHtml(t.id)}" data-submit-reply="${escapeHtml(t.id)}" class="hidden flex flex-col sm:flex-row gap-2 pt-1">
                    <input type="text" required value="${escapeHtml(t.reply)}" placeholder="اكتب الرد الرسمي للطالب..." class="flex-1 px-3 py-2 text-sm bg-brand-50 border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                    <button type="submit" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition shrink-0">إرسال الرد</button>
                  </form>`
                : ''
            }
          </article>`
        )
        .join('');

      body.addEventListener('click', (e) => {
        const fixBtn = e.target.closest('[data-fix-tkt]');
        if (fixBtn && canReplyToTickets()) {
          const tkt = state.tickets.find((x) => x.id === fixBtn.dataset.fixTkt);
          if (tkt) {
            tkt.status = 'تم الإصلاح';
            saveState();
            renderBottomNav();
            renderInboxView();
            showToast(`تم تحديد التذكرة ${tkt.code} كـ تم الإصلاح`);
          }
          return;
        }
        const replyBtn = e.target.closest('[data-open-reply]');
        if (replyBtn) {
          const form = document.getElementById(`replyForm-${replyBtn.dataset.openReply}`);
          if (form) {
            form.classList.toggle('hidden');
            const inp = form.querySelector('input');
            if (inp) inp.focus();
          }
        }
      });

      body.addEventListener('submit', (e) => {
        const form = e.target.closest('[data-submit-reply]');
        if (!form || !canReplyToTickets()) return;
        e.preventDefault();
        const tkt = state.tickets.find((x) => x.id === form.dataset.submitReply);
        const text = form.querySelector('input').value.trim();
        if (!tkt || !text) return;
        tkt.reply = text;
        tkt.repliedBy = state.currentUser.name;
        tkt.status = 'تم الإصلاح';
        if (tkt.ownerId) pushNotification('تم الرد على تذكرتك', tkt.code, tkt.ownerId);
        saveState();
        renderBottomNav();
        renderInboxView();
        showToast(`تم إرسال الرد على التذكرة ${tkt.code}`);
      });
    }

    function renderMemberDirectMail(body, myDirectMail) {
      const otherMembers = state.members.filter((m) => m.id !== state.currentUser.id);
      body.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm flex items-center justify-between gap-2">
          <div>
            <div class="text-sm font-extrabold text-brand-900">صندوق بريدي الخاص</div>
            <div class="text-[11px] text-slate-500 font-semibold">الرسائل الموجهة مباشرة لحسابك كعضو اتحاد</div>
          </div>
          <button id="sendDirectMailBtn" type="button" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition">مراسلة عضو</button>
        </div>
        <div class="space-y-2.5" id="directMailList">
          ${
            myDirectMail.length
              ? myDirectMail
                  .map(
                    (dm) => `
                    <article class="bg-white rounded-2xl border ${dm.unread ? 'border-brand-900/40' : 'border-slate-200/90'} p-4 shadow-sm space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="text-xs font-extrabold text-brand-900">${escapeHtml(dm.fromName)} • <span class="text-slate-500 font-semibold">${escapeHtml(dm.time)}</span></div>
                        ${dm.unread ? `<button type="button" data-read-dm="${escapeHtml(dm.id)}" class="text-[11px] font-bold bg-brand-100 text-brand-900 px-2.5 py-1 rounded-lg">تمت القراءة</button>` : `<span class="text-[10px] text-slate-400 font-bold">مقروء</span>`}
                      </div>
                      <div class="text-sm font-extrabold text-brand-900">${escapeHtml(dm.subject)}</div>
                      <p class="text-xs text-slate-700 leading-relaxed bg-brand-50 p-3 rounded-xl">${escapeHtml(dm.body)}</p>
                    </article>`
                  )
                  .join('')
              : `<div class="bg-white rounded-2xl border border-slate-200 p-7 text-center text-xs font-bold text-slate-500">لا توجد رسائل خاصة في صندوقك حالياً.</div>`
          }
        </div>`;

      document.getElementById('sendDirectMailBtn').addEventListener('click', () => {
        openModal(
          'إرسال رسالة خاصة إلى عضو',
          `<form id="dmSendForm" class="space-y-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">اختر العضو المستلم</label>
              <select id="dmToSelect" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                ${otherMembers.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} — ${escapeHtml(m.department)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">الموضوع</label>
              <input id="dmSub" type="text" required placeholder="عنوان الرسالة" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">الرسالة</label>
              <textarea id="dmMsg" rows="3" required placeholder="اكتب رسالتك..." class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl"></textarea>
            </div>
            <button type="submit" class="w-full bg-brand-900 text-white font-bold text-sm py-2.5 rounded-xl">إرسال</button>
          </form>`
        );

        document.getElementById('dmSendForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const toId = document.getElementById('dmToSelect').value;
          const subject = document.getElementById('dmSub').value.trim();
          const msg = document.getElementById('dmMsg').value.trim();
          if (!toId || !subject || !msg) return;
          state.directMail.unshift({
            id: 'dm-' + Date.now(),
            toMemberId: toId,
            fromName: state.currentUser.name,
            subject,
            body: msg,
            time: 'الآن',
            unread: true,
          });
          saveState();
          closeModal();
          showToast('تم إرسال الرسالة الخاصة للعضو');
        });
      });

      document.getElementById('directMailList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-read-dm]');
        if (!btn) return;
        const item = state.directMail.find((d) => d.id === btn.dataset.readDm);
        if (item) {
          item.unread = false;
          saveState();
          renderBottomNav();
          renderInboxView();
        }
      });
    }
