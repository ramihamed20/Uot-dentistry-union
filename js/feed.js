'use strict';
/* ---------------- Home View (Posts Only) ---------------- */
    function renderComposer() {
      const card = document.getElementById('postComposerCard');
      if (!isMemberOrAdmin()) {
        card.classList.add('hidden');
        card.innerHTML = '';
        return;
      }
      card.classList.remove('hidden');

      const draft = Object.fromEntries(['newPostText','newPostCategory','pollOpt1','pollOpt2','pollOpt3'].map(id => [id, document.getElementById(id)?.value || '']));
      const initials = state.currentUser.name.trim().slice(0, 2);
      card.innerHTML = `
        <form id="createPostForm" class="space-y-3">
          <div class="flex items-start gap-2.5">
            ${
              state.currentUser.avatar
                ? `<img src="${safeImage(state.currentUser.avatar)}" alt="صورة" class="w-9 h-9 rounded-full object-cover shrink-0" />`
                : `<div class="w-9 h-9 rounded-full bg-brand-900 text-white flex items-center justify-center font-extrabold text-xs shrink-0">${escapeHtml(initials)}</div>`
            }
            <textarea maxlength="4000" id="newPostText" rows="2" required placeholder="انشر منشوراً جديداً لطلبة الكلية..." class="w-full p-2.5 text-sm bg-brand-50 focus:bg-white border border-slate-200 rounded-2xl focus:outline-none focus:border-brand-900 transition resize-none"></textarea>
          </div>
          <div id="composerImagePreviewWrap" class="${pendingPostImageData ? '' : 'hidden'} relative rounded-2xl overflow-hidden border border-slate-200 max-h-56">
            <img src="${safeImage(pendingPostImageData)}" alt="معاينة الصورة" class="w-full max-h-56 object-cover" />
            <button id="removePostImgBtn" type="button" aria-label="إزالة الصورة" class="absolute top-2 left-2 bg-brand-950/75 text-white p-1.5 rounded-full">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>
          <div id="composerPollWrap" class="${composerPollEnabled ? '' : 'hidden'} bg-brand-50 border border-slate-200 rounded-2xl p-3 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-extrabold text-brand-900">خيارات استطلاع الرأي</span>
              <button id="closePollComposerBtn" type="button" class="text-[11px] font-bold text-slate-500 hover:text-brand-900">إلغاء</button>
            </div>
            <input id="pollOpt1" type="text" placeholder="الخيار الأول *" class="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
            <input id="pollOpt2" type="text" placeholder="الخيار الثاني *" class="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
            <input id="pollOpt3" type="text" placeholder="الخيار الثالث (اختياري)" class="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div class="flex items-center gap-1.5 flex-wrap">
              <select id="newPostCategory" class="text-xs font-bold bg-brand-50 border border-slate-200 text-brand-900 px-2.5 py-2 rounded-xl focus:outline-none">
                <option value="منشورات رسمية">منشورات رسمية</option>
                <option value="منشورات عامة">منشورات عامة</option>
              </select>
              <label class="inline-flex items-center gap-1.5 text-xs font-bold text-brand-900 bg-brand-50 hover:bg-brand-100 px-2.5 py-2 rounded-xl cursor-pointer transition">
                <i data-lucide="image-plus" class="w-4 h-4"></i>
                <span>صورة</span>
                <input id="newPostImageInput" type="file" accept="image/*" class="hidden" />
              </label>
              <button id="togglePollComposerBtn" type="button" class="inline-flex items-center gap-1.5 text-xs font-bold ${composerPollEnabled ? 'bg-brand-900 text-white' : 'text-brand-900 bg-brand-50 hover:bg-brand-100'} px-2.5 py-2 rounded-xl transition">
                <i data-lucide="bar-chart-2" class="w-4 h-4"></i>
                <span>استطلاع</span>
              </button>
            </div>
            <button type="submit" class="inline-flex items-center gap-1.5 bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition active:scale-95">
              <i data-lucide="send" class="w-3.5 h-3.5"></i>
              <span>نشر</span>
            </button>
          </div>
        </form>`;

      Object.entries(draft).forEach(([id, value]) => { const input = document.getElementById(id); if (input && value) input.value = value; });
      document.getElementById('newPostImageInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (!acceptedImage(file)) { showToast('اختر صورة JPG أو PNG أو WebP أو GIF حتى 512 KB'); e.target.value = ''; return; }
        const owner = state.currentUser?.id;
        readDataUrl(file, data => {
          if (state.currentUser?.id !== owner) return;
          pendingPostImageData = data;
          renderComposer();
        });
      });

      const removeImgBtn = document.getElementById('removePostImgBtn');
      if (removeImgBtn) {
        removeImgBtn.addEventListener('click', () => {
          pendingPostImageData = '';
          renderComposer();
        });
      }

      document.getElementById('togglePollComposerBtn').addEventListener('click', () => {
        composerPollEnabled = !composerPollEnabled;
        renderComposer();
      });
      const closePollBtn = document.getElementById('closePollComposerBtn');
      if (closePollBtn) {
        closePollBtn.addEventListener('click', () => {
          composerPollEnabled = false;
          renderComposer();
        });
      }

      document.getElementById('createPostForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const content = document.getElementById('newPostText').value.trim();
        const category = document.getElementById('newPostCategory').value;
        if (!content) return;

        let pollObj = null;
        if (composerPollEnabled) {
          const rawOpts = [
            document.getElementById('pollOpt1').value.trim(),
            document.getElementById('pollOpt2').value.trim(),
            document.getElementById('pollOpt3').value.trim(),
          ].filter(Boolean);
          if (new Set(rawOpts).size < 2 || new Set(rawOpts).size !== rawOpts.length) { showToast('أدخل خيارين مختلفين على الأقل دون تكرار'); return; }
          if (rawOpts.length >= 2) {
            pollObj = {
              options: rawOpts.map((txt, i) => ({ id: `opt-${Date.now()}-${i}`, text: txt, votes: 0 })),
              voters: {},
            };
          }
        }

        state.posts.unshift({
          id: 'post-' + Date.now(),
          authorId: state.currentUser.id,
          authorName: state.currentUser.name,
          authorBadge: 'عضو',
          authorRole: state.currentUser.department || 'اتحاد الطلبة',
          category,
          timeLabel: 'الآن',
          content,
          image: pendingPostImageData || '',
          likes: 0,
          poll: pollObj,
          comments: [],
        });
        if (category === 'منشورات رسمية') {
          pushNotification('منشور رسمي جديد', `${state.currentUser.name}: ${content.slice(0, 70)}`);
        }
        pendingPostImageData = '';
        composerPollEnabled = false;
        document.getElementById('createPostForm').reset();
        saveState();
        renderHotline();
        renderComposer();
        renderFeed();
        showToast('تم نشر المنشور في الصفحة الرئيسية');
      });

      if (window.lucide) lucide.createIcons();
    }

    function renderClinicalCasesBoard(list) {
      const q = state.feedSearch.trim().toLowerCase();
      const filtered = state.clinicalCases.filter((c) => {
        const matchDept = clinicalFilterDept === 'الكل' || c.department === clinicalFilterDept;
        const matchQ = !q || c.title.toLowerCase().includes(q) || c.details.toLowerCase().includes(q) || c.department.toLowerCase().includes(q);
        return matchDept && matchQ;
      });

      list.innerHTML = `
        <div class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 p-3.5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="text-sm font-extrabold text-brand-900">لوحة حالات العيادات التعليمية</div>
              <div class="text-[11px] text-slate-500 font-semibold">تبادل وطلب الحالات السريرية لطلبة السنوات السريرية</div>
            </div>
            <button id="openAddCaseModalBtn" type="button" class="shrink-0 bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95">+ إضافة حالة</button>
          </div>
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" id="clinicalDeptTabs">
            ${['الكل', ...CLINICAL_DEPARTMENTS]
              .map(
                (d) => `<button type="button" data-cdept="${escapeHtml(d)}" class="shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                  clinicalFilterDept === d ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 hover:bg-brand-100'
                }">${escapeHtml(d)}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="space-y-3">
          ${
            filtered.length
              ? filtered
                  .map(
                    (c, idx) => `
                    <article style="animation-delay:${Math.min(idx, 5) * 45}ms" class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 p-4 space-y-2.5">
                      <div class="flex items-start justify-between gap-2">
                        <div class="space-y-1">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md ${c.type === 'متاحة للتسليم' ? 'bg-brand-900 text-white' : 'bg-brand-100 text-brand-900'}">${escapeHtml(c.type)}</span>
                            <span class="text-[10px] font-bold text-slate-500">${escapeHtml(c.department)} • ${escapeHtml(c.year)}</span>
                          </div>
                          <h3 class="text-sm font-extrabold text-brand-900">${escapeHtml(c.title)}</h3>
                        </div>
                        <span class="text-[10px] font-extrabold px-2.5 py-1 rounded-full ${c.status === 'متاحة' ? 'bg-brand-100 text-brand-900' : 'bg-slate-100 text-slate-500'} shrink-0">${escapeHtml(c.status)}</span>
                      </div>
                      <p class="text-xs text-slate-700 leading-relaxed bg-brand-50 rounded-xl p-3">${escapeHtml(c.details)}</p>
                      <div class="flex items-center justify-between gap-2 pt-1 text-[11px]">
                        <span class="text-slate-500 font-semibold">${escapeHtml(c.posterName)} • ${escapeHtml(c.time)}</span>
                        <div class="flex items-center gap-1.5">
                          ${
                            state.currentUser && (isAdmin() || state.currentUser.id === c.posterId)
                              ? `<button type="button" data-toggle-case-status="${escapeHtml(c.id)}" class="font-bold px-2.5 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200">${c.status === 'متاحة' ? 'تحديد كمستلمة' : 'إعادة إتاحة'}</button>`
                              : ''
                          }
                          <button type="button" data-contact-case="${escapeHtml(c.id)}" class="font-bold px-3 py-1.5 rounded-lg bg-brand-900 hover:bg-brand-800 text-white transition active:scale-95">تواصل</button>
                        </div>
                      </div>
                    </article>`
                  )
                  .join('')
              : '<div class="apple-surface bg-white rounded-2xl border border-slate-200 p-7 text-center text-xs font-bold text-slate-500">لا توجد حالات سريرية مطابقة حالياً.</div>'
          }
        </div>`;

      document.getElementById('clinicalDeptTabs').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cdept]');
        if (!btn) return;
        clinicalFilterDept = btn.dataset.cdept;
        renderFeed();
      });

      document.getElementById('openAddCaseModalBtn').addEventListener('click', () => {
        if (!state.currentUser) {
          showToast('سجّل الدخول كطالب أو عضو من تبويب حسابي لإضافة حالة');
          switchBottomTab('account');
          return;
        }
        openModal(
          'إضافة حالة سريرية',
          `<form id="addClinicalCaseForm" class="space-y-3">
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">النوع</label>
                <select id="caseTypeInput" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                  <option value="متاحة للتسليم">متاحة للتسليم</option>
                  <option value="مطلوب حالة">مطلوب حالة</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">السنة</label>
                <select id="caseYearInput" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                  <option>السنة الرابعة</option>
                  <option>السنة الخامسة</option>
                  <option>الامتياز</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">القسم السريري</label>
              <select id="caseDeptInput" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                ${CLINICAL_DEPARTMENTS.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">عنوان الحالة *</label>
              <input id="caseTitleInput" type="text" required placeholder="مثال: حالة حشوة Class II أو تنظيف لثة" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">التفاصيل والمواعيد *</label>
              <textarea maxlength="4000" id="caseDetailsInput" rows="3" required placeholder="الأيام المناسبة — دون أسماء المرضى أو بياناتهم الشخصية" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl"></textarea>
            </div>
            <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">نشر الحالة</button>
          </form>`
        );
        document.getElementById('addClinicalCaseForm').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const title = document.getElementById('caseTitleInput').value.trim();
          const details = document.getElementById('caseDetailsInput').value.trim();
          if (!title || !details) return;
          state.clinicalCases.unshift({
            id: 'case-' + Date.now(),
            type: document.getElementById('caseTypeInput').value,
            department: document.getElementById('caseDeptInput').value,
            title,
            details,
            year: document.getElementById('caseYearInput').value,
            posterId: state.currentUser.id,
            posterName: state.currentUser.name,
            status: 'متاحة',
            time: 'الآن',
          });
          saveState();
          closeModal();
          renderFeed();
          showToast('تم نشر الحالة في لوحة العيادات التعليمية');
        });
      });

      if (window.lucide) lucide.createIcons();
    }

    function renderStudentVoiceBox(list) {
      const q = state.feedSearch.trim().toLowerCase();
      const filtered = state.proposals.filter(
        (pr) => !q || pr.title.toLowerCase().includes(q) || pr.details.toLowerCase().includes(q) || pr.category.toLowerCase().includes(q)
      );
      const stages = ['قيد التصويت', 'رُفع للعمادة', 'تم التنفيذ'];

      list.innerHTML = `
        <div class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 p-3.5 flex items-center justify-between gap-2">
          <div>
            <div class="text-sm font-extrabold text-brand-900">صندوق صوت الطالب</div>
            <div class="text-[11px] text-slate-500 font-semibold">اطرح مقترحاً وصوّت — المقترحات التي تبلغ ${PROPOSAL_THRESHOLD} صوتاً تُرفع للعمادة</div>
          </div>
          <button id="openAddProposalBtn" type="button" class="shrink-0 bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95">+ مقترح</button>
        </div>

        <div class="space-y-3">
          ${
            filtered.length
              ? filtered
                  .map((pr, idx) => {
                    const uid = state.currentUser ? state.currentUser.id : '';
                    const voted = uid && Array.isArray(pr.voters) && pr.voters.includes(uid);
                    const pct = Math.min(100, Math.round(((Number(pr.votes) || 0) / PROPOSAL_THRESHOLD) * 100));
                    const stageIdx = Math.max(0, stages.indexOf(pr.status));
                    return `
                      <article style="animation-delay:${Math.min(idx, 5) * 45}ms" class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 p-4 space-y-3">
                        <div class="flex items-start justify-between gap-2">
                          <div class="space-y-1 min-w-0">
                            <div class="flex items-center gap-1.5 flex-wrap">
                              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-brand-100 text-brand-900">${escapeHtml(pr.category)}</span>
                              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md ${pr.status === 'تم التنفيذ' ? 'bg-brand-900 text-white' : 'bg-brand-50 text-brand-900 border border-slate-200'}">${escapeHtml(pr.status)}</span>
                            </div>
                            <h3 class="text-sm font-extrabold text-brand-900 leading-snug">${escapeHtml(pr.title)}</h3>
                            <div class="text-[11px] text-slate-400 font-semibold">${escapeHtml(pr.authorName)} • ${escapeHtml(pr.time)}</div>
                          </div>
                          <button type="button" data-upvote-prop="${escapeHtml(pr.id)}" class="shrink-0 flex flex-col items-center justify-center min-w-[56px] px-2.5 py-2 rounded-2xl border transition active:scale-95 ${
                            voted ? 'bg-brand-900 text-white border-brand-900' : 'bg-brand-50 hover:bg-brand-100 text-brand-900 border-slate-200'
                          }">
                            <i data-lucide="chevron-up" class="w-4 h-4"></i>
                            <span class="text-xs font-extrabold leading-none">${pr.votes}</span>
                          </button>
                        </div>

                        <p class="text-xs text-slate-700 leading-relaxed bg-brand-50 rounded-xl p-3">${escapeHtml(pr.details)}</p>

                        <!-- 3-Stage Progress Tracker -->
                        <div class="space-y-1.5">
                          <div class="flex items-center justify-between text-[10px] font-bold text-slate-500">
                            <span>التصويت (${pr.votes}/${PROPOSAL_THRESHOLD})</span>
                            <span>${pct}%</span>
                          </div>
                          <div class="w-full h-1.5 rounded-full bg-brand-100 overflow-hidden">
                            <div class="poll-bar-fill h-full rounded-full bg-brand-900" style="width:${pct}%"></div>
                          </div>
                          <div class="grid grid-cols-3 gap-1 pt-1 text-center text-[10px] font-extrabold">
                            ${stages
                              .map(
                                (st, i) => `<div class="py-1 rounded-lg ${i <= stageIdx ? 'bg-brand-900 text-white' : 'bg-brand-50 text-slate-400'}">${st}</div>`
                              )
                              .join('')}
                          </div>
                        </div>

                        ${
                          pr.unionNote
                            ? `<div class="bg-brand-100/70 border border-brand-900/15 rounded-xl p-2.5 text-xs text-brand-900">
                                <span class="font-extrabold">تحديث الاتحاد: </span>${escapeHtml(pr.unionNote)}
                              </div>`
                            : ''
                        }

                        ${
                          isAdmin()
                            ? `<div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                <span class="text-[11px] font-bold text-slate-500">تحديث الحالة (أدمن):</span>
                                <div class="flex items-center gap-1.5">
                                  <select data-prop-status="${escapeHtml(pr.id)}" class="text-[11px] font-bold bg-brand-50 border border-slate-200 rounded-lg px-2 py-1 text-brand-900">
                                    ${stages.map((st) => `<option value="${st}" ${pr.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                                  </select>
                                  <button type="button" data-prop-note="${escapeHtml(pr.id)}" class="text-[11px] font-bold bg-brand-900 text-white px-2.5 py-1 rounded-lg">إضافة رد</button>
                                </div>
                              </div>`
                            : ''
                        }
                      </article>`;
                  })
                  .join('')
              : '<div class="apple-surface bg-white rounded-2xl border border-slate-200 p-7 text-center text-xs font-bold text-slate-500">لا توجد مقترحات مطابقة حالياً.</div>'
          }
        </div>`;

      document.getElementById('openAddProposalBtn').addEventListener('click', () => {
        if (!state.currentUser) {
          showToast('سجّل الدخول كطالب أو عضو من تبويب حسابي لطرح مقترح');
          switchBottomTab('account');
          return;
        }
        openModal(
          'طرح مقترح جديد في صندوق صوت الطالب',
          `<form id="addProposalForm" class="space-y-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">المجال</label>
              <select id="propCatIn" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                <option>العيادات التعليمية</option>
                <option>المرافق والمدرجات</option>
                <option>الشؤون الأكاديمية</option>
                <option>الأنشطة الطلابية</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">عنوان المقترح *</label>
              <input id="propTitleIn" type="text" required placeholder="مثال: توفير خدمة طباعة داخل الكلية" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">تفاصيل المقترح وأثره على الطلبة *</label>
              <textarea maxlength="4000" id="propDetailsIn" rows="3" required placeholder="اشرح فكرة المقترح وفائدته..." class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl"></textarea>
            </div>
            <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">نشر المقترح للتصويت</button>
          </form>`
        );
        document.getElementById('addProposalForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const title = document.getElementById('propTitleIn').value.trim();
          const details = document.getElementById('propDetailsIn').value.trim();
          if (!title || !details) return;
          state.proposals.unshift({
            id: 'prop-' + Date.now(),
            title,
            category: document.getElementById('propCatIn').value,
            details,
            authorName: state.currentUser.name,
            time: 'الآن',
            votes: 1,
            voters: [state.currentUser.id],
            status: 'قيد التصويت',
            unionNote: '',
          });
          pushNotification('مقترح جديد في صوت الطالب', `${state.currentUser.name}: ${title}`);
          saveState();
          closeModal();
          renderFeed();
          showToast('تم نشر مقترحك في صندوق صوت الطالب');
        });
      });

      list.querySelectorAll('[data-prop-status]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const pr = state.proposals.find((x) => x.id === sel.dataset.propStatus);
          if (pr) {
            pr.status = sel.value;
            pushNotification(`تحديث حالة مقترح: ${pr.status}`, pr.title);
            saveState();
            renderFeed();
            showToast(`تم تحديث حالة المقترح إلى: ${pr.status}`);
          }
        });
      });

      if (window.lucide) lucide.createIcons();
    }

    function renderEventsCalendar(list) {
      const q = state.feedSearch.trim().toLowerCase();
      const filtered = state.events.filter(
        (ev) => !q || ev.title.toLowerCase().includes(q) || ev.department.toLowerCase().includes(q) || ev.location.toLowerCase().includes(q)
      );

      list.innerHTML = `
        <div class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 p-3.5 flex items-center justify-between gap-2">
          <div>
            <div class="text-sm font-extrabold text-brand-900">تقويم الفعاليات والأيام العلمية</div>
            <div class="text-[11px] text-slate-500 font-semibold">ورش العمل والمحاضرات القادمة في كلية طب الأسنان</div>
          </div>
          ${
            isMemberOrAdmin()
              ? `<button id="openAddEventModalBtn" type="button" class="shrink-0 bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95">+ فعالية</button>`
              : ''
          }
        </div>

        <div class="space-y-3">
          ${
            filtered.length
              ? filtered
                  .map(
                    (ev, idx) => `
                    <article style="animation-delay:${Math.min(idx, 5) * 45}ms" class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 p-4 flex items-center gap-3.5">
                      <div class="w-14 h-16 rounded-2xl bg-brand-900 text-white flex flex-col items-center justify-center shrink-0">
                        <span class="text-lg font-extrabold leading-none">${escapeHtml(ev.day)}</span>
                        <span class="text-[10px] font-bold text-white/80 mt-1">${escapeHtml(ev.month)}</span>
                      </div>
                      <div class="flex-1 min-w-0 space-y-1">
                        <h3 class="text-xs sm:text-sm font-extrabold text-brand-900 leading-snug">${escapeHtml(ev.title)}</h3>
                        <div class="text-[11px] text-slate-500 font-semibold truncate">${escapeHtml(ev.department)}</div>
                        <div class="flex items-center gap-2 text-[11px] text-slate-500 font-semibold flex-wrap">
                          <span class="inline-flex items-center gap-1"><i data-lucide="map-pin" class="w-3 h-3"></i>${escapeHtml(ev.location)}</span>
                          <span>•</span>
                          <span class="inline-flex items-center gap-1"><i data-lucide="clock" class="w-3 h-3"></i>${escapeHtml(ev.time)}</span>
                        </div>
                      </div>
                      <button type="button" data-toggle-event-remind="${escapeHtml(ev.id)}" class="shrink-0 inline-flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-xl transition active:scale-95 ${
                        ev.reminded ? 'bg-brand-900 text-white' : 'bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200'
                      }">
                        <i data-lucide="${ev.reminded ? 'bell-ring' : 'bell'}" class="w-3.5 h-3.5"></i>
                        <span>${ev.reminded ? 'مُذكَّر' : 'تذكير'}</span>
                      </button>
                    </article>`
                  )
                  .join('')
              : '<div class="apple-surface bg-white rounded-2xl border border-slate-200 p-7 text-center text-xs font-bold text-slate-500">لا توجد فعاليات مطابقة حالياً.</div>'
          }
        </div>`;

      const addEvtBtn = document.getElementById('openAddEventModalBtn');
      if (addEvtBtn) {
        addEvtBtn.addEventListener('click', () => {
          openModal(
            'إضافة فعالية أو محاضرة جديدة',
            `<form id="addEventForm" class="space-y-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">عنوان الفعالية *</label>
                <input id="evtTitleIn" type="text" required placeholder="مثال: اليوم العلمي لقسم اللثة" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
              </div>
              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">اليوم *</label>
                  <input id="evtDayIn" type="text" required placeholder="30" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl text-center" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">الشهر *</label>
                  <input id="evtMonthIn" type="text" required value="ديسمبر" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl text-center" />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">الوقت *</label>
                  <input id="evtTimeIn" type="text" required placeholder="10:00 ص" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl text-center" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">القسم المنظّم *</label>
                <input id="evtDeptIn" type="text" required value="${escapeHtml(state.currentUser.department || 'اتحاد الطلبة')}" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">المكان / المدرج *</label>
                <input id="evtLocIn" type="text" required placeholder="المدرج الرئيسي — كلية طب الأسنان" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl" />
              </div>
              <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">إضافة إلى التقويم</button>
            </form>`
          );
          document.getElementById('addEventForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const title = document.getElementById('evtTitleIn').value.trim();
            if (!title) return;
            state.events.unshift({
              id: 'evt-' + Date.now(),
              day: document.getElementById('evtDayIn').value.trim() || '1',
              month: document.getElementById('evtMonthIn').value.trim() || 'يناير',
              time: document.getElementById('evtTimeIn').value.trim() || '10:00 ص',
              department: document.getElementById('evtDeptIn').value.trim(),
              location: document.getElementById('evtLocIn').value.trim(),
              title,
              reminded: false,
            });
            pushNotification('فعالية جديدة في التقويم', `${title} — ${document.getElementById('evtDayIn').value.trim()} ${document.getElementById('evtMonthIn').value.trim()}`);
            saveState();
            closeModal();
            renderFeed();
            showToast('تمت إضافة الفعالية للتقويم');
          });
        });
      }

      if (window.lucide) lucide.createIcons();
    }

    function renderFeed() {
      const list = document.getElementById('feedPostsList');
      if (state.feedCategory === 'العيادات') {
        renderClinicalCasesBoard(list);
        return;
      }
      if (state.feedCategory === 'الفعاليات') {
        renderEventsCalendar(list);
        return;
      }
      if (state.feedCategory === 'صوت الطالب') {
        renderStudentVoiceBox(list);
        return;
      }
      const q = state.feedSearch.trim().toLowerCase();
      const filtered = state.posts
        .filter((p) => {
          const matchCat = state.feedCategory === 'الكل' || p.category === state.feedCategory;
          const matchQ = !q || p.content.toLowerCase().includes(q) || p.authorName.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
          return matchCat && matchQ;
        })
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

      if (!filtered.length) {
        list.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm font-semibold">لا توجد منشورات مطابقة حالياً.</div>`;
        return;
      }

      list.innerHTML = filtered
        .map((p, idx) => {
          const liked = currentLikes().includes(p.id);
          const likesCount = (Number(p.likes) || 0) + Object.values(state.likesByUser).filter(ids => Array.isArray(ids) && ids.includes(p.id)).length;
          const showComments = Boolean(state.openComments[p.id]);
          const canComment = Boolean(state.currentUser); // Student, Member, or Admin can comment; Guest can only view
          const delayMs = Math.min(idx, 5) * 45;

          return `
            <article style="animation-delay:${delayMs}ms" class="apple-card-in apple-surface bg-white rounded-[22px] border border-slate-200/80 overflow-hidden">
              <div class="p-4 pb-2 flex items-start justify-between gap-2.5">
                <button type="button" data-view-member="${escapeHtml(p.authorId || '')}" data-view-member-name="${escapeHtml(p.authorName)}" class="flex items-center gap-2.5 min-w-0 text-right group">
                  <div class="logo-surface w-10 h-10 rounded-full bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                    <img src="assets/uot_logo.png" alt="شعار" class="w-full h-full object-contain" />
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="font-extrabold text-brand-900 text-sm truncate group-hover:underline">${escapeHtml(p.authorName)}</span>
                      <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-brand-900 text-white">${escapeHtml(p.authorBadge || 'عضو')}</span>
                    </div>
                    <div class="text-[11px] text-slate-500 font-semibold truncate">${escapeHtml(p.authorRole)} • ${escapeHtml(p.timeLabel)}</div>
                  </div>
                </button>
                <div class="flex items-center gap-1.5 shrink-0">
                  ${p.pinned ? `<span class="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-1 rounded-lg bg-brand-100 text-brand-900"><i data-lucide="pin" class="w-3 h-3"></i><span>مثبت</span></span>` : ''}
                  <span class="text-[11px] font-bold px-2.5 py-1 rounded-lg ${p.category === 'منشورات رسمية' ? 'bg-brand-900 text-white' : 'bg-brand-100 text-brand-900'}">${escapeHtml(p.category)}</span>
                  ${
                    state.currentUser && (isAdmin() || (isMemberOrAdmin() && p.authorId === state.currentUser.id))
                      ? `<div class="flex items-center gap-1">
                          ${isAdmin() ? `<button type="button" data-pin-post="${escapeHtml(p.id)}" title="${p.pinned ? 'إلغاء التثبيت' : 'تثبيت المنشور'}" class="w-7 h-7 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 flex items-center justify-center transition"><i data-lucide="pin" class="w-3.5 h-3.5"></i></button>` : ''}
                          <button type="button" data-edit-post="${escapeHtml(p.id)}" title="تعديل المنشور" class="w-7 h-7 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-900 flex items-center justify-center transition"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                          <button type="button" data-delete-post="${escapeHtml(p.id)}" title="حذف المنشور" class="w-7 h-7 rounded-lg bg-brand-50 hover:bg-brand-100 text-slate-500 hover:text-brand-900 flex items-center justify-center transition"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                        </div>`
                      : ''
                  }
                </div>
              </div>

              <div class="px-4 py-2 text-sm text-slate-800 leading-relaxed whitespace-pre-line">${escapeHtml(p.content)}</div>

              ${
                p.poll && Array.isArray(p.poll.options) && p.poll.options.length
                  ? (() => {
                      const voterKey = state.currentUser ? state.currentUser.id : '';
                      const myVote = voterKey && p.poll.voters ? p.poll.voters[voterKey] : '';
                      const totalVotes = p.poll.options.reduce((sum, o) => sum + (Number(o.votes) || 0), 0);
                      return `
                        <div class="px-4 py-2 space-y-2">
                          ${p.poll.options
                            .map((opt) => {
                              const pct = totalVotes > 0 ? Math.round(((Number(opt.votes) || 0) / totalVotes) * 100) : 0;
                              const isPicked = myVote === opt.id;
                              return `
                                <button type="button" data-vote-post="${escapeHtml(p.id)}" data-vote-opt="${escapeHtml(opt.id)}" class="relative w-full text-right overflow-hidden rounded-xl border ${isPicked ? 'border-brand-900' : 'border-slate-200/90'} bg-brand-50 hover:bg-brand-100/70 px-3 py-2.5 transition active:scale-[0.985]">
                                  <span class="poll-bar-fill absolute inset-y-0 right-0 ${isPicked ? 'bg-brand-900/15' : 'bg-brand-900/8'}" style="width:${myVote ? pct : 0}%"></span>
                                  <span class="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-brand-900">
                                    <span class="flex items-center gap-1.5">
                                      ${isPicked ? '<i data-lucide="check-circle-2" class="w-3.5 h-3.5 shrink-0"></i>' : ''}
                                      <span>${escapeHtml(opt.text)}</span>
                                    </span>
                                    ${myVote ? `<span class="font-mono text-[11px] font-extrabold shrink-0">${pct}%</span>` : ''}
                                  </span>
                                </button>`;
                            })
                            .join('')}
                          <div class="text-[11px] text-slate-400 font-semibold">${totalVotes} صوت${myVote ? ' • تم تسجيل صوتك' : ' • اضغط على خيار للتصويت'}</div>
                        </div>`;
                    })()
                  : ''
              }

              ${
                p.image
                  ? `<div class="mt-2 bg-brand-50 border-y border-slate-100 overflow-hidden"><img src="${safeImage(p.image)}" alt="صورة المنشور" class="post-img-zoom w-full max-h-80 object-cover" /></div>`
                  : ''
              }

              <div class="px-4 py-2 flex items-center justify-between text-xs text-slate-500 font-semibold border-b border-slate-100">
                <span class="flex items-center gap-1.5">
                  <span class="w-5 h-5 rounded-full bg-brand-900 text-white inline-flex items-center justify-center"><i data-lucide="thumbs-up" class="w-3 h-3"></i></span>
                  <span>${likesCount} إعجاب</span>
                </span>
                <button type="button" data-toggle-comments="${escapeHtml(p.id)}" class="hover:underline">${p.comments.length} تعليق</button>
              </div>

              <div class="grid grid-cols-3 divide-x divide-x-reverse divide-slate-100 text-xs font-bold">
                <button type="button" data-like-post="${escapeHtml(p.id)}" class="min-h-[44px] flex items-center justify-center gap-1.5 hover:bg-brand-50 transition ${liked ? 'text-brand-900 bg-brand-100/70' : 'text-slate-600'}">
                  <i data-lucide="thumbs-up" class="w-4 h-4"></i>
                  <span>${liked ? 'أعجبني' : 'إعجاب'}</span>
                </button>
                <button type="button" data-toggle-comments="${escapeHtml(p.id)}" class="min-h-[44px] flex items-center justify-center gap-1.5 text-slate-600 hover:bg-brand-50 transition">
                  <i data-lucide="message-circle" class="w-4 h-4"></i>
                  <span>تعليق</span>
                </button>
                <button type="button" data-share-post="${escapeHtml(p.id)}" class="min-h-[44px] flex items-center justify-center gap-1.5 text-slate-600 hover:bg-brand-50 transition">
                  <i data-lucide="share-2" class="w-4 h-4"></i>
                  <span>مشاركة</span>
                </button>
              </div>

              <div class="${showComments ? 'apple-comment-in' : 'hidden'} bg-brand-50 border-t border-slate-200/80 p-3.5 space-y-3">
                <div class="space-y-2">
                  ${
                    p.comments.length
                      ? p.comments
                          .map(
                            (cm) => `
                            <div class="bg-white rounded-2xl border border-slate-200/80 px-3.5 py-2.5 space-y-1">
                              <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-extrabold text-brand-900 flex items-center gap-1.5">
                                  <span>${escapeHtml(cm.author)}</span>
                                  ${cm.badge ? `<span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-brand-100 text-brand-900">${escapeHtml(cm.badge)}</span>` : ''}
                                </span>
                                <div class="flex items-center gap-1.5">
                                  <span class="text-[10px] text-slate-400">${escapeHtml(cm.time)}</span>
                                  ${
                                    ownsComment(cm)
                                      ? `<button type="button" data-del-comment-post="${escapeHtml(p.id)}" data-del-comment-id="${escapeHtml(cm.id)}" title="حذف التعليق" class="text-slate-400 hover:text-brand-900 p-0.5 transition"><i data-lucide="trash-2" class="w-3 h-3"></i></button>`
                                      : ''
                                  }
                                </div>
                              </div>
                              <p class="text-xs text-slate-700 leading-relaxed">${escapeHtml(cm.text)}</p>
                            </div>`
                          )
                          .join('')
                      : `<p class="text-xs text-slate-400 text-center py-1">لا توجد تعليقات بعد.</p>`
                  }
                </div>

                ${
                  canComment
                    ? `<form data-comment-form="${escapeHtml(p.id)}" class="flex items-center gap-2">
                        <input type="text" required placeholder="اكتب تعليقاً..." class="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-brand-900" />
                        <button type="submit" class="bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition">إرسال</button>
                      </form>`
                    : `<div class="bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-500 text-center font-semibold">
                        للزوار: يمكنك قراءة التعليقات فقط. لكتابة تعليق يرجى التسجيل من تبويب حسابي
                      </div>`
                }
              </div>
            </article>`;
        })
        .join('');

      if (window.lucide) lucide.createIcons();
    }
