'use strict';
/* ---------------- Horizontal Moving Rectangular Featured Posts (Top of Home) ---------------- */
    function renderHotline() {
      const track = document.getElementById('featuredPostsTrack');
      if (!track) return;
      const featured = state.posts.slice(0, 6);
      const motmMember = state.memberOfMonth ? state.members.find((m) => m.id === state.memberOfMonth.memberId) : null;
      const motmCardHtml = motmMember
        ? `<button type="button" data-featured-motm="${escapeHtml(motmMember.id)}" dir="rtl" class="motm-card apple-surface apple-surface-interactive mx-1.5 w-[272px] sm:w-[310px] h-[114px] shrink-0 rounded-[20px] border p-3 flex items-center gap-3 text-right overflow-hidden">
            <div class="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center font-extrabold text-lg text-white shrink-0 overflow-hidden">
              ${motmMember.avatar ? `<img src="${safeImage(motmMember.avatar)}" alt="${escapeHtml(motmMember.name)}" class="w-full h-full object-cover" />` : escapeHtml(motmMember.name.slice(0, 2))}
            </div>
            <div class="flex-1 min-w-0 space-y-1">
              <div class="inline-flex items-center gap-1 text-[10px] font-extrabold bg-white/20 text-white px-2 py-0.5 rounded-md">
                <i data-lucide="award" class="w-3 h-3"></i>
                <span>عضو الشهر • ${escapeHtml(state.memberOfMonth.monthLabel)}</span>
              </div>
              <div class="text-xs sm:text-sm font-extrabold text-white truncate">${escapeHtml(motmMember.name)}</div>
              <div class="text-[11px] text-white/80 font-semibold line-clamp-1">${escapeHtml(state.memberOfMonth.reason || motmMember.department)}</div>
            </div>
          </button>`
        : '';

      const makeCards = (items) =>
        motmCardHtml +
        items
          .map((p) => {
            const excerpt = p.content.length > 92 ? p.content.slice(0, 92) + '...' : p.content;
            return `
              <button type="button" data-featured-post="${escapeHtml(p.id)}" dir="rtl" class="apple-surface apple-surface-interactive mx-1.5 w-[272px] sm:w-[310px] h-[114px] shrink-0 bg-white rounded-[20px] border border-slate-200/80 hover:border-brand-900/30 p-3 flex items-stretch gap-2.5 text-right overflow-hidden">
                <span class="w-1 rounded-full ${p.category === 'منشورات رسمية' ? 'bg-brand-900' : 'bg-brand-700/40'} shrink-0"></span>
                <div class="flex-1 min-w-0 flex flex-col justify-between">
                  <div class="flex items-center justify-between gap-1.5">
                    <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md ${p.category === 'منشورات رسمية' ? 'bg-brand-900 text-white' : 'bg-brand-100 text-brand-900'} truncate">${escapeHtml(p.category)}</span>
                    <span class="text-[10px] text-slate-400 font-semibold shrink-0">${escapeHtml(p.timeLabel)}</span>
                  </div>
                  <p class="text-xs font-bold text-brand-900 leading-snug line-clamp-2">${escapeHtml(excerpt)}</p>
                  <div class="text-[10px] text-slate-500 font-semibold truncate">${escapeHtml(p.authorName)}</div>
                </div>
                ${
                  p.image
                    ? `<img src="${safeImage(p.image)}" alt="صورة" class="w-16 h-full rounded-xl object-cover shrink-0 border border-slate-100" />`
                    : ''
                }
              </button>`;
          })
          .join('');

      const pass = makeCards(featured);
      track.innerHTML = `<div class="flex items-center">${pass}</div>`;
    }

    /* ---------------- Public Member Directory & Viewable Member Profile + Direct Message ---------------- */
    function openMembersDirectoryModal() {
      const listHtml = state.members
        .map((m) => {
          const initials = (m.name || 'عض').trim().slice(0, 2);
          return `
            <div class="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-brand-50 border border-slate-200/80">
              <button type="button" data-open-profile-id="${escapeHtml(m.id)}" class="flex items-center gap-2.5 min-w-0 text-right flex-1">
                ${
                  m.avatar
                    ? `<img src="${safeImage(m.avatar)}" alt="${escapeHtml(m.name)}" class="w-11 h-11 rounded-xl object-cover shrink-0" />`
                    : `<div class="w-11 h-11 rounded-xl bg-brand-900 text-white flex items-center justify-center font-extrabold text-sm shrink-0">${escapeHtml(initials)}</div>`
                }
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs sm:text-sm font-extrabold text-brand-900 truncate">${escapeHtml(m.name)}</span>
                    <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-brand-900 text-white">${m.roleType === 'admin' ? 'أدمن' : 'عضو'}</span>
                  </div>
                  <div class="text-[11px] text-slate-500 font-semibold truncate">${escapeHtml(m.department)} • ${escapeHtml(m.year)}</div>
                  <div class="mt-0.5">${renderStarsHtml(m.stars)}</div>
                </div>
              </button>
              <button type="button" data-open-profile-id="${escapeHtml(m.id)}" class="shrink-0 text-xs font-bold bg-white hover:bg-brand-100 text-brand-900 border border-slate-200 px-3 py-1.5 rounded-xl transition">عرض</button>
            </div>`;
        })
        .join('');

      openModal('أعضاء اتحاد طلبة طب الأسنان', `<div id="membersDirModalList" class="space-y-2.5">${listHtml}</div>`);
      document.getElementById('membersDirModalList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-open-profile-id]');
        if (btn) openMemberProfileModal(btn.dataset.openProfileId);
      });
    }

    function openMemberProfileModal(memberId, fallbackName) {
      const m = state.members.find((x) => x.id === memberId) || (fallbackName ? state.members.find((x) => x.name === fallbackName) : null);
      if (!m) {
        showToast('تعذر العثور على ملف هذا العضو');
        return;
      }
      const initials = (m.name || 'عض').trim().slice(0, 2);
      const isSelf = state.currentUser && state.currentUser.id === m.id;

      openModal(
        'ملف عضو الاتحاد',
        `<div class="space-y-4">
          <div class="flex items-center gap-3.5 pb-4 border-b border-slate-100">
            ${
              m.avatar
                ? `<img src="${safeImage(m.avatar)}" alt="${escapeHtml(m.name)}" class="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0" />`
                : `<div class="w-16 h-16 rounded-2xl bg-brand-900 text-white flex items-center justify-center font-extrabold text-lg shrink-0">${escapeHtml(initials)}</div>`
            }
            <div class="min-w-0 space-y-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h4 class="text-base font-extrabold text-brand-900">${escapeHtml(m.name)}</h4>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-brand-900 text-white">${m.roleType === 'admin' ? 'عضو • أدمن' : 'عضو'}</span>
              </div>
              <div class="text-xs font-bold text-slate-600">${escapeHtml(m.roleTitle || 'عضو اتحاد')} — ${escapeHtml(m.department)}</div>
              <div class="text-[11px] font-semibold text-slate-500">${escapeHtml(m.year)}</div>
              <div class="flex items-center gap-1.5 pt-0.5">
                ${renderStarsHtml(m.stars)}
                <span class="text-[11px] font-bold text-slate-500">(${m.stars}/5)</span>
              </div>
            </div>
          </div>

          ${
            state.memberOfMonth && state.memberOfMonth.memberId === m.id
              ? `<div class="motm-card rounded-2xl p-3 flex items-center gap-2.5 text-white">
                  <div class="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0"><i data-lucide="award" class="w-5 h-5"></i></div>
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold">عضو الشهر — ${escapeHtml(state.memberOfMonth.monthLabel)}</div>
                    <div class="text-[11px] text-white/85 leading-snug">${escapeHtml(state.memberOfMonth.reason)}</div>
                  </div>
                </div>`
              : ''
          }
          <div class="space-y-2.5">
            <div class="bg-brand-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
              <div class="text-[11px] font-extrabold text-brand-900">السيرة الذاتية</div>
              <p class="text-xs text-slate-700 leading-relaxed">${escapeHtml(m.bio || 'عضو فعّال في اتحاد طلبة كلية طب وجراحة الفم والأسنان بجامعة طرابلس.')}</p>
            </div>
            <div class="bg-brand-50 border border-slate-200/80 rounded-xl p-3 space-y-1">
              <div class="text-[11px] font-extrabold text-brand-900">الإنجازات والأنشطة</div>
              <p class="text-xs text-slate-700 leading-relaxed">${escapeHtml(m.achievements || 'المساهمة في تنظيم أنشطة وبرامج الاتحاد الطلابية.')}</p>
            </div>
          </div>

          ${
            isSelf
              ? `<div class="text-center text-xs font-bold text-slate-500 bg-brand-50 rounded-xl py-2.5">هذا ملفك الشخصي كما يراه الطلبة والمشرفون الآخرون</div>`
              : state.currentUser
                ? `<button id="modalMessageMemberBtn" type="button" class="w-full inline-flex items-center justify-center gap-2 bg-brand-900 hover:bg-brand-800 text-white text-sm font-bold py-3 rounded-xl transition active:scale-95">
                    <i data-lucide="message-square" class="w-4 h-4"></i>
                    <span>مراسلة ${escapeHtml(m.name)} في الدردشة</span>
                  </button>`
                : `<div class="space-y-2">
                    <div class="text-center text-xs font-semibold text-slate-500">لمراسلة هذا العضو في الدردشة، يرجى تسجيل الدخول بحساب طالب أو عضو.</div>
                    <button id="modalGoLoginBtn" type="button" class="w-full bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold py-2.5 rounded-xl transition">الانتقال إلى حسابي</button>
                  </div>`
          }
        </div>`
      );

      const msgBtn = document.getElementById('modalMessageMemberBtn');
      if (msgBtn) {
        msgBtn.addEventListener('click', () => startDirectChatWithMember(m));
      }
      const goLoginBtn = document.getElementById('modalGoLoginBtn');
      if (goLoginBtn) {
        goLoginBtn.addEventListener('click', () => {
          closeModal();
          switchBottomTab('account');
        });
      }
    }

    function startDirectChatWithMember(member) {
      if (!state.currentUser || !member || state.currentUser.id === member.id) return;
      const myId = state.currentUser.id;
      const myRoleLabel = state.currentUser.roleType === 'student' ? 'طالب' : state.currentUser.roleType === 'admin' ? 'أدمن' : 'عضو';
      const targetRoleLabel = member.roleType === 'student' ? 'طالب' : member.roleType === 'admin' ? 'أدمن' : 'عضو';

      let thread = state.privateChats.find(
        (c) => c.participants.some((p) => p.id === myId) && c.participants.some((p) => p.id === member.id)
      );
      if (!thread) {
        thread = {
          id: 'pchat-' + Date.now(),
          participants: [
            { id: myId, name: state.currentUser.name, roleLabel: myRoleLabel },
            { id: member.id, name: member.name, roleLabel: targetRoleLabel },
          ],
          unreadBy: [],
          messages: [],
        };
        state.privateChats.unshift(thread);
        saveState();
      }

      state.chatMode = 'direct';
      state.activeDirectChatId = thread.id;
      closeModal();
      switchBottomTab('chat');
    }
