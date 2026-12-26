'use strict';
function refreshAllViews() {
      syncCurrentUser();
      const searchWrap = document.getElementById('headerSearchWrap');
      if (searchWrap) searchWrap.classList.toggle('hidden', state.activeBottomTab !== 'home');
      renderNotifBadge();
      renderHotline();
      renderHeaderAuth();
      renderBottomNav();
      renderComposer();
      renderFeed();
      if (state.activeBottomTab === 'inbox') renderInboxView();
      if (state.activeBottomTab === 'chat') renderChatView();
      if (state.activeBottomTab === 'account') renderAccountView();
    }

    function initApp() {
      loadState();
      try { if (!localStorage.getItem(STORAGE_KEY)) state.darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (_) {}
      applyTheme();
      refreshAllViews();

      document.getElementById('headerHomeBtn').addEventListener('click', () => switchBottomTab('home'));
      document.getElementById('themeToggleBtn').addEventListener('click', toggleDarkMode);
      document.getElementById('notifBellBtn').addEventListener('click', openNotificationsModal);
      document.getElementById('closeModalBtn').addEventListener('click', closeModal);
      document.addEventListener('keydown', e => {
        const backdrop = document.getElementById('modalBackdrop');
        if (backdrop.classList.contains('hidden')) return;
        if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
        if (e.key === 'Tab') {
          const items = [...backdrop.querySelectorAll('button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex="0"]')].filter(el => el.getClientRects().length);
          const first = items[0], last = items.at(-1);
          if (!first) return;
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
      document.getElementById('modalBackdrop').addEventListener('click', (e) => {
        if (e.target.id === 'modalBackdrop') closeModal();
      });

      function updateCategorySlider() {
        const bar = document.getElementById('catSliderBar');
        const activeBtn = document.querySelector('#feedFilterTabs .feed-cat-tab.is-selected');
        if (!bar || !activeBtn) return;
        const inset = Math.round(activeBtn.offsetWidth * 0.16);
        bar.style.left = (activeBtn.offsetLeft + inset) + 'px';
        bar.style.width = Math.max(24, activeBtn.offsetWidth - inset * 2) + 'px';
      }
      requestAnimationFrame(updateCategorySlider);
      window.addEventListener('resize', updateCategorySlider);

      // Subtle floating shadow on header when scrolled
      const topHeaderEl = document.querySelector('header');
      window.addEventListener('scroll', () => {
        if (topHeaderEl) topHeaderEl.classList.toggle('is-scrolled', window.scrollY > 8);
      }, { passive: true });

      document.getElementById('feedFilterTabs').addEventListener('click', (e) => {
        const btn = e.target.closest('.feed-cat-tab');
        if (!btn) return;
        state.feedCategory = btn.dataset.fcat;
        document.querySelectorAll('.feed-cat-tab').forEach((b) => {
          const active = b.dataset.fcat === state.feedCategory;
          b.className = active
            ? 'feed-cat-tab is-selected flex-1 min-w-[58px] py-2.5 text-xs sm:text-sm font-bold text-brand-900 whitespace-nowrap'
            : 'feed-cat-tab flex-1 min-w-[58px] py-2.5 text-xs sm:text-sm font-semibold text-slate-500 hover:text-brand-900 whitespace-nowrap';
        });
        updateCategorySlider();
        renderFeed();
      });

      const searchInputEl = document.getElementById('feedSearchInput');
      const clearSearchBtn = document.getElementById('clearSearchBtn');
      searchInputEl.addEventListener('input', (e) => {
        state.feedSearch = e.target.value;
        if (clearSearchBtn) clearSearchBtn.classList.toggle('hidden', !state.feedSearch.length);
        if (state.activeBottomTab !== 'home' && state.feedSearch.trim()) {
          switchBottomTab('home');
        }
        renderFeed();
      });
      if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
          searchInputEl.value = '';
          state.feedSearch = '';
          clearSearchBtn.classList.add('hidden');
          renderFeed();
          searchInputEl.focus();
        });
      }

      document.getElementById('featuredPostsTrack').addEventListener('click', (e) => {
        const motmCard = e.target.closest('[data-featured-motm]');
        if (motmCard) {
          openMemberProfileModal(motmCard.dataset.featuredMotm);
          return;
        }
        const card = e.target.closest('[data-featured-post]');
        if (!card) return;
        const p = state.posts.find((x) => x.id === card.dataset.featuredPost);
        if (!p) return;
        openModal(
          p.category,
          `<div class="space-y-3">
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div class="text-xs font-extrabold text-brand-900">${escapeHtml(p.authorName)} <span class="text-slate-400 font-semibold">• ${escapeHtml(p.timeLabel)}</span></div>
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-brand-900 text-white">${escapeHtml(p.category)}</span>
            </div>
            ${p.image ? `<img src="${safeImage(p.image)}" alt="صورة المنشور" class="w-full max-h-60 object-cover rounded-2xl border border-slate-200" />` : ''}
            <p class="text-sm text-slate-800 leading-relaxed whitespace-pre-line">${escapeHtml(p.content)}</p>
            <button id="featuredViewAuthorBtn" type="button" class="w-full bg-brand-50 hover:bg-brand-100 text-brand-900 border border-slate-200 text-xs font-bold py-2.5 rounded-xl transition">عرض ملف الناشر ومراسلته</button>
          </div>`
        );
        const aBtn = document.getElementById('featuredViewAuthorBtn');
        if (aBtn) {
          aBtn.addEventListener('click', () => openMemberProfileModal(p.authorId, p.authorName));
        }
      });

      document.getElementById('feedPostsList').addEventListener('click', (e) => {
        const voteBtn = e.target.closest('[data-vote-post]');
        if (voteBtn) {
          if (!state.currentUser) {
            showToast('سجّل الدخول كطالب أو عضو من تبويب حسابي للمشاركة في التصويت');
            return;
          }
          const post = state.posts.find((p) => p.id === voteBtn.dataset.votePost);
          const optId = voteBtn.dataset.voteOpt;
          if (post && post.poll) {
            if (!post.poll.voters) post.poll.voters = {};
            const uid = state.currentUser.id;
            const prevOptId = post.poll.voters[uid];
            if (prevOptId === optId) return;
            if (prevOptId) {
              const prevObj = post.poll.options.find((o) => o.id === prevOptId);
              if (prevObj && prevObj.votes > 0) prevObj.votes -= 1;
            }
            const nextObj = post.poll.options.find((o) => o.id === optId);
            if (nextObj) nextObj.votes = (Number(nextObj.votes) || 0) + 1;
            post.poll.voters[uid] = optId;
            saveState();
            renderFeed();
            showToast('تم تسجيل تصويتك بنجاح');
          }
          return;
        }
        const toggleCaseBtn = e.target.closest('[data-toggle-case-status]');
        if (toggleCaseBtn) {
          const cs = state.clinicalCases.find((x) => x.id === toggleCaseBtn.dataset.toggleCaseStatus);
          if (cs && state.currentUser && (isAdmin() || cs.posterId === state.currentUser.id)) {
            cs.status = cs.status === 'متاحة' ? 'تم الاستلام' : 'متاحة';
            saveState();
            renderFeed();
            showToast(`تم تحديث حالة العيادة إلى: ${cs.status}`);
          }
          return;
        }
        const contactCaseBtn = e.target.closest('[data-contact-case]');
        if (contactCaseBtn) {
          if (!state.currentUser) {
            showToast('سجّل الدخول من تبويب حسابي للتواصل حول الحالة');
            switchBottomTab('account');
            return;
          }
          const cs = state.clinicalCases.find((x) => x.id === contactCaseBtn.dataset.contactCase);
          if (cs) {
            const member = [...state.members, ...state.students].find((m) => m.id === cs.posterId);
            if (member && member.id !== state.currentUser.id) startDirectChatWithMember(member);
            else showToast(member ? 'أنت صاحب هذه الحالة' : 'صاحب الحالة غير متاح للمراسلة');
          }
          return;
        }
        const upvoteBtn = e.target.closest('[data-upvote-prop]');
        if (upvoteBtn) {
          if (!state.currentUser) {
            showToast('سجّل الدخول كطالب أو عضو من تبويب حسابي للتصويت على المقترحات');
            return;
          }
          const pr = state.proposals.find((x) => x.id === upvoteBtn.dataset.upvoteProp);
          if (pr) {
            if (!Array.isArray(pr.voters)) pr.voters = [];
            const uid = state.currentUser.id;
            const already = pr.voters.includes(uid);
            if (already) {
              pr.voters = pr.voters.filter((x) => x !== uid);
              pr.votes = Math.max(0, (Number(pr.votes) || 1) - 1);
            } else {
              pr.voters.push(uid);
              pr.votes = (Number(pr.votes) || 0) + 1;
              if (pr.votes >= PROPOSAL_THRESHOLD && pr.status === 'قيد التصويت') {
                pushNotification('مقترح بلغ النصاب ويحتاج مراجعة الإدارة', pr.title);
              }
            }
            saveState();
            renderFeed();
            showToast(already ? 'تم سحب تأييدك للمقترح' : 'تم تسجيل تأييدك للمقترح');
          }
          return;
        }
        const propNoteBtn = e.target.closest('[data-prop-note]');
        if (propNoteBtn && isAdmin()) {
          const pr = state.proposals.find((x) => x.id === propNoteBtn.dataset.propNote);
          if (pr) {
            openModal(
              'إضافة رد رسمي على المقترح',
              `<form id="propNoteForm" class="space-y-3">
                <div class="text-xs font-extrabold text-brand-900">${escapeHtml(pr.title)}</div>
                <textarea id="propNoteText" rows="3" required placeholder="اكتب تحديث الاتحاد أو رد العمادة..." class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">${escapeHtml(pr.unionNote || '')}</textarea>
                <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">حفظ الرد</button>
              </form>`
            );
            document.getElementById('propNoteForm').addEventListener('submit', (ev) => {
              ev.preventDefault();
              pr.unionNote = document.getElementById('propNoteText').value.trim();
              pushNotification('رد جديد على مقترح في صوت الطالب', `${pr.title}: ${pr.unionNote.slice(0, 60)}`);
              saveState();
              closeModal();
              renderFeed();
              showToast('تم حفظ رد الاتحاد على المقترح');
            });
          }
          return;
        }
        const remindBtn = e.target.closest('[data-toggle-event-remind]');
        if (remindBtn && !state.currentUser) { showToast('سجّل الدخول لحفظ التذكير'); switchBottomTab('account'); return; }
        if (remindBtn) {
          const ev = state.events.find((x) => x.id === remindBtn.dataset.toggleEventRemind);
          if (ev) {
            ev.reminded = !ev.reminded;
            if (ev.reminded) {
              pushNotification('تم تفعيل تذكير الفعالية محلياً', `${ev.title} (${ev.day} ${ev.month} — ${ev.time})`, state.currentUser.id);
            }
            saveState();
            renderFeed();
            showToast(ev.reminded ? `تم تفعيل التذكير: ${ev.title}` : 'تم إلغاء التذكير');
          }
          return;
        }
        const pinBtn = e.target.closest('[data-pin-post]');
        if (pinBtn && isAdmin()) {
          const post = state.posts.find((p) => p.id === pinBtn.dataset.pinPost);
          if (post) {
            post.pinned = !post.pinned;
            saveState();
            renderFeed();
            showToast(post.pinned ? 'تم تثبيت المنشور في أعلى الرئيسية' : 'تم إلغاء تثبيت المنشور');
          }
          return;
        }
        const editBtn = e.target.closest('[data-edit-post]');
        if (editBtn && state.currentUser) {
          const post = state.posts.find((p) => p.id === editBtn.dataset.editPost);
          if (post && (isAdmin() || post.authorId === state.currentUser.id)) {
            openModal(
              'تعديل المنشور',
              `<form id="editPostModalForm" class="space-y-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">التصنيف</label>
                  <select id="editPostCatInput" class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">
                    <option value="منشورات رسمية" ${post.category === 'منشورات رسمية' ? 'selected' : ''}>منشورات رسمية</option>
                    <option value="منشورات عامة" ${post.category === 'منشورات عامة' ? 'selected' : ''}>منشورات عامة</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1">نص المنشور *</label>
                  <textarea maxlength="4000" id="editPostContentInput" rows="4" required class="w-full px-3 py-2 bg-brand-50 border border-slate-200 rounded-xl">${escapeHtml(post.content)}</textarea>
                </div>
                <button type="submit" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-2.5 rounded-xl">حفظ التعديلات</button>
              </form>`
            );
            document.getElementById('editPostModalForm').addEventListener('submit', (ev) => {
              ev.preventDefault();
              const txt = document.getElementById('editPostContentInput').value.trim();
              if (!txt) return;
              post.content = txt;
              post.category = document.getElementById('editPostCatInput').value;
              saveState();
              closeModal();
              renderHotline();
              renderFeed();
              showToast('تم حفظ تعديل المنشور');
            });
          }
          return;
        }
        const delPostBtn = e.target.closest('[data-delete-post]');
        if (delPostBtn && state.currentUser) {
          const post = state.posts.find((p) => p.id === delPostBtn.dataset.deletePost);
          if (post && (isAdmin() || post.authorId === state.currentUser.id)) {
            openModal(
              'حذف المنشور',
              `<div class="space-y-4">
                <p class="text-xs sm:text-sm text-slate-700 leading-relaxed">هل أنت متأكد من حذف هذا المنشور نهائياً؟ لا يمكن التراجع عن هذا الإجراء.</p>
                <div class="grid grid-cols-2 gap-2">
                  <button id="cancelDelPostBtn" type="button" class="py-2.5 rounded-xl text-xs font-bold bg-brand-50 text-brand-900 border border-slate-200">إلغاء</button>
                  <button id="confirmDelPostBtn" type="button" class="py-2.5 rounded-xl text-xs font-bold bg-brand-900 text-white">تأكيد الحذف</button>
                </div>
              </div>`
            );
            document.getElementById('cancelDelPostBtn').addEventListener('click', closeModal);
            document.getElementById('confirmDelPostBtn').addEventListener('click', () => {
              state.posts = state.posts.filter((x) => x.id !== post.id);
              saveState();
              closeModal();
              renderHotline();
              renderFeed();
              showToast('تم حذف المنشور');
            });
          }
          return;
        }
        const delCmBtn = e.target.closest('[data-del-comment-id]');
        if (delCmBtn && state.currentUser) {
          const post = state.posts.find((p) => p.id === delCmBtn.dataset.delCommentPost);
          const comment = post?.comments.find(c => c.id === delCmBtn.dataset.delCommentId);
          if (comment && ownsComment(comment)) {
            post.comments = post.comments.filter((c) => c.id !== delCmBtn.dataset.delCommentId);
            saveState();
            renderFeed();
            showToast('تم حذف التعليق');
          }
          return;
        }
        const profBtn = e.target.closest('[data-view-member]');
        if (profBtn) {
          openMemberProfileModal(profBtn.dataset.viewMember, profBtn.dataset.viewMemberName);
          return;
        }
        const likeBtn = e.target.closest('[data-like-post]');
        if (likeBtn) {
          const pid = likeBtn.dataset.likePost;
          if (!state.currentUser) { showToast('سجّل الدخول للإعجاب'); switchBottomTab('account'); return; }
          const liked = currentLikes();
          const adding = !liked.includes(pid);
          state.likesByUser[state.currentUser.id] = adding ? [...liked, pid] : liked.filter(x => x !== pid);
          saveState();
          renderFeed();
          if (adding) {
            const freshBtn = document.querySelector(`[data-like-post="${pid}"] svg`);
            if (freshBtn) freshBtn.classList.add('apple-pop');
          }
          return;
        }
        const toggleCm = e.target.closest('[data-toggle-comments]');
        if (toggleCm) {
          const pid = toggleCm.dataset.toggleComments;
          state.openComments[pid] = !state.openComments[pid];
          renderFeed();
          return;
        }
        const shareBtn = e.target.closest('[data-share-post]');
        if (shareBtn) {
          const post = state.posts.find((p) => p.id === shareBtn.dataset.sharePost);
          if (post) {
            copyText(`${post.authorName}: ${post.content}`);
            showToast('تم نسخ المنشور للمشاركة');
          }
        }
      });

      document.getElementById('feedPostsList').addEventListener('submit', (e) => {
        const form = e.target.closest('[data-comment-form]');
        if (!form || !state.currentUser) return;
        e.preventDefault();
        const pid = form.dataset.commentForm;
        const text = form.querySelector('input').value.trim();
        if (!text) return;
        const post = state.posts.find((p) => p.id === pid);
        if (!post) return;
        post.comments.push({
          id: 'cm-' + Date.now(),
          author: state.currentUser.name,
          authorId: state.currentUser.id,
          badge: state.currentUser.roleType === 'student' ? 'طالب' : 'عضو',
          text,
          time: 'الآن',
        });
        state.openComments[pid] = true;
        saveState();
        renderFeed();
        showToast('تمت إضافة تعليقك');
      });

      if (window.lucide) lucide.createIcons();
    }

    window.addEventListener('DOMContentLoaded', initApp);
