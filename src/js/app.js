(function () {
  const {
    round2,
    formatINR,
    formatSignedINR,
    validateMemberName,
    validateExpense,
    calculateSummary,
    SAMPLE_DATA
  } = window.ExpenseLogic;

  const STORAGE_KEY = 'smart_group_expense_splitter_v1';

  const CATEGORY_BADGE_CLASSES = {
    Hotel: 'text-bg-primary',
    Food: 'text-bg-success',
    Transport: 'text-bg-info',
    Tickets: 'text-bg-warning',
    Shopping: 'text-bg-danger',
    Other: 'text-bg-secondary'
  };

  const els = {
    alertContainer: document.getElementById('alertContainer'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    memberForm: document.getElementById('memberForm'),
    memberNameInput: document.getElementById('memberNameInput'),
    membersList: document.getElementById('membersList'),
    expenseForm: document.getElementById('expenseForm'),
    expenseDesc: document.getElementById('expenseDesc'),
    expenseAmount: document.getElementById('expenseAmount'),
    expenseTaxTip: document.getElementById('expenseTaxTip'),
    expensePaidBy: document.getElementById('expensePaidBy'),
    expenseCategory: document.getElementById('expenseCategory'),
    splitEqual: document.getElementById('splitEqual'),
    splitCustom: document.getElementById('splitCustom'),
    customSplitContainer: document.getElementById('customSplitContainer'),
    customSplitInputs: document.getElementById('customSplitInputs'),
    customSplitStatus: document.getElementById('customSplitStatus'),
    totalExpensesValue: document.getElementById('totalExpensesValue'),
    perPersonShareValue: document.getElementById('perPersonShareValue'),
    membersCountValue: document.getElementById('membersCountValue'),
    expensesCountValue: document.getElementById('expensesCountValue'),
    balanceTableBody: document.getElementById('balanceTableBody'),
    settlementTableBody: document.getElementById('settlementTableBody'),
    settledBanner: document.getElementById('settledBanner'),
    expenseHistoryBody: document.getElementById('expenseHistoryBody')
  };

  let state = loadState();
  let alertTimer = null;

  function cloneSampleData() {
    return {
      members: [...SAMPLE_DATA.members],
      expenses: SAMPLE_DATA.expenses.map((e) => ({
        ...e,
        customSplits: e.customSplits ? { ...e.customSplits } : null
      }))
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.members) && Array.isArray(parsed.expenses)) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback to sample data if storage is unavailable or corrupted
    }
    const initial = cloneSampleData();
    saveState(initial);
    return initial;
  }

  function saveState(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_) {
      // Ignore storage quota errors in restricted environments
    }
  }

  function showAlert(message, type = 'success') {
    clearTimeout(alertTimer);
    els.alertContainer.innerHTML = '';

    const div = document.createElement('div');
    div.className = `alert alert-${type} alert-dismissible fade show py-2 px-3 small`;
    div.setAttribute('role', 'alert');
    div.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-close py-2';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => div.remove());

    div.appendChild(closeBtn);
    els.alertContainer.appendChild(div);

    alertTimer = setTimeout(() => {
      div.remove();
    }, 4500);
  }

  function renderMembers() {
    els.membersList.innerHTML = '';
    if (state.members.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'text-secondary small';
      empty.textContent = 'No members yet. Add group members above.';
      els.membersList.appendChild(empty);
    } else {
      state.members.forEach((member) => {
        const chip = document.createElement('span');
        chip.className = 'member-chip';

        const nameSpan = document.createElement('span');
        nameSpan.textContent = member;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.setAttribute('aria-label', `Remove ${member}`);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => handleRemoveMember(member));

        chip.appendChild(nameSpan);
        chip.appendChild(removeBtn);
        els.membersList.appendChild(chip);
      });
    }

    // Update Paid By dropdown while preserving current selection if still valid
    const prevSelected = els.expensePaidBy.value;
    els.expensePaidBy.innerHTML = '';

    if (state.members.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Add members first';
      els.expensePaidBy.appendChild(opt);
      els.expensePaidBy.disabled = true;
    } else {
      els.expensePaidBy.disabled = false;
      state.members.forEach((member) => {
        const opt = document.createElement('option');
        opt.value = member;
        opt.textContent = member;
        els.expensePaidBy.appendChild(opt);
      });
      if (state.members.includes(prevSelected)) {
        els.expensePaidBy.value = prevSelected;
      }
    }

    renderCustomSplitInputs();
  }

  function renderCustomSplitInputs() {
    const isCustom = els.splitCustom.checked;
    els.customSplitContainer.classList.toggle('d-none', !isCustom);
    if (!isCustom) return;

    const prevValues = {};
    els.customSplitInputs.querySelectorAll('input[data-member]').forEach((inp) => {
      prevValues[inp.dataset.member] = inp.value;
    });

    els.customSplitInputs.innerHTML = '';
    if (state.members.length === 0) {
      const msg = document.createElement('div');
      msg.className = 'small text-secondary';
      msg.textContent = 'Add members to enter custom shares.';
      els.customSplitInputs.appendChild(msg);
      updateCustomSplitStatus();
      return;
    }

    state.members.forEach((member) => {
      const row = document.createElement('div');
      row.className = 'input-group input-group-sm';

      const label = document.createElement('span');
      label.className = 'input-group-text';
      label.style.minWidth = '110px';
      label.textContent = member;

      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'form-control';
      input.min = '0';
      input.step = '0.01';
      input.placeholder = '0';
      input.dataset.member = member;
      if (prevValues[member] !== undefined) {
        input.value = prevValues[member];
      }
      input.addEventListener('input', updateCustomSplitStatus);

      row.appendChild(label);
      row.appendChild(input);
      els.customSplitInputs.appendChild(row);
    });

    updateCustomSplitStatus();
  }

  function updateCustomSplitStatus() {
    if (!els.splitCustom.checked) return;
    const target = Number(els.expenseAmount.value) || 0;
    let sum = 0;
    els.customSplitInputs.querySelectorAll('input[data-member]').forEach((inp) => {
      sum += Number(inp.value) || 0;
    });
    const remaining = round2(target - sum);
    if (target <= 0) {
      els.customSplitStatus.textContent = `Sum: ${formatINR(sum)}`;
      els.customSplitStatus.className = 'small text-secondary';
    } else if (Math.abs(remaining) < 0.01) {
      els.customSplitStatus.textContent = 'Matches total ✓';
      els.customSplitStatus.className = 'small text-success fw-semibold';
    } else {
      els.customSplitStatus.textContent = `Remaining: ${formatSignedINR(remaining)}`;
      els.customSplitStatus.className = 'small text-danger fw-semibold';
    }
  }

  function renderDashboardAndTables() {
    const summary = calculateSummary(state.members, state.expenses);

    els.totalExpensesValue.textContent = formatINR(summary.totalExpenses);
    els.perPersonShareValue.textContent = formatINR(summary.perPersonShare);
    els.membersCountValue.textContent = String(state.members.length);
    els.expensesCountValue.textContent = String(state.expenses.length);

    // Individual Balance Summary
    els.balanceTableBody.innerHTML = '';
    if (summary.balances.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.className = 'text-center text-secondary py-3';
      td.textContent = 'No members added yet.';
      tr.appendChild(td);
      els.balanceTableBody.appendChild(tr);
    } else {
      summary.balances.forEach((b) => {
        const tr = document.createElement('tr');

        const tdMember = document.createElement('td');
        tdMember.textContent = b.member;

        const tdPaid = document.createElement('td');
        tdPaid.textContent = formatINR(b.paid);

        const tdShare = document.createElement('td');
        tdShare.textContent = formatINR(b.share);

        const tdBalance = document.createElement('td');
        const balanceBadge = document.createElement('span');
        balanceBadge.textContent = formatSignedINR(b.balance);
        if (b.balance > 0.005) {
          tdBalance.className = 'balance-positive';
          balanceBadge.className = 'badge text-bg-success';
        } else if (b.balance < -0.005) {
          tdBalance.className = 'balance-negative';
          balanceBadge.className = 'badge text-bg-danger';
        } else {
          tdBalance.className = 'balance-zero';
          balanceBadge.className = 'badge text-bg-secondary';
        }
        tdBalance.appendChild(balanceBadge);

        tr.append(tdMember, tdPaid, tdShare, tdBalance);
        els.balanceTableBody.appendChild(tr);
      });
    }

    // Final Settlement
    els.settlementTableBody.innerHTML = '';
    if (summary.settlements.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.className = 'text-center text-secondary py-3';
      td.textContent = state.expenses.length === 0
        ? 'Add expenses to calculate settlements.'
        : 'No transfers needed — everyone is even.';
      tr.appendChild(td);
      els.settlementTableBody.appendChild(tr);
    } else {
      summary.settlements.forEach((s) => {
        const tr = document.createElement('tr');

        const tdFrom = document.createElement('td');
        const fromArrow = document.createElement('i');
        fromArrow.className = 'bi bi-arrow-right text-secondary ms-2';
        fromArrow.setAttribute('aria-hidden', 'true');
        tdFrom.append(s.from, fromArrow);

        const tdTo = document.createElement('td');
        tdTo.textContent = s.to;

        const tdAmt = document.createElement('td');
        tdAmt.textContent = formatINR(s.amount);

        tr.append(tdFrom, tdTo, tdAmt);
        els.settlementTableBody.appendChild(tr);
      });
    }

    els.settledBanner.classList.toggle('d-none', state.expenses.length === 0);

    // Expense History
    els.expenseHistoryBody.innerHTML = '';
    if (state.expenses.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.className = 'text-center text-secondary py-3';
      td.textContent = 'No expenses recorded yet.';
      tr.appendChild(td);
      els.expenseHistoryBody.appendChild(tr);
    } else {
      state.expenses.forEach((exp) => {
        const tr = document.createElement('tr');
        const taxPct = Number(exp.taxTipPercent) || 0;
        const total = round2(exp.amount * (1 + taxPct / 100));

        const tdDesc = document.createElement('td');
        tdDesc.textContent = exp.description;
        if (taxPct > 0) {
          const badge = document.createElement('span');
          badge.className = 'badge text-bg-light border ms-2 fw-normal';
          badge.textContent = `+${taxPct}% tax/tip`;
          tdDesc.appendChild(badge);
        }

        const tdCat = document.createElement('td');
        const catBadge = document.createElement('span');
        catBadge.className = `badge ${CATEGORY_BADGE_CLASSES[exp.category] || 'text-bg-secondary'}`;
        catBadge.textContent = exp.category;
        tdCat.appendChild(catBadge);

        const tdPaidBy = document.createElement('td');
        tdPaidBy.textContent = exp.paidBy;

        const tdSplit = document.createElement('td');
        tdSplit.textContent = exp.splitType === 'custom' ? 'Custom' : 'Equal';

        const tdTotal = document.createElement('td');
        tdTotal.textContent = formatINR(total);

        const tdAction = document.createElement('td');
        tdAction.className = 'text-end';
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-outline-danger btn-sm py-0 px-2';
        const delIcon = document.createElement('i');
        delIcon.className = 'bi bi-trash me-1';
        delIcon.setAttribute('aria-hidden', 'true');
        delBtn.append(delIcon, 'Delete');
        delBtn.addEventListener('click', () => handleDeleteExpense(exp.id));
        tdAction.appendChild(delBtn);

        tr.append(tdDesc, tdCat, tdPaidBy, tdSplit, tdTotal, tdAction);
        els.expenseHistoryBody.appendChild(tr);
      });
    }
  }

  function renderAll() {
    renderMembers();
    renderDashboardAndTables();
  }

  function handleAddMember(e) {
    e.preventDefault();
    const res = validateMemberName(els.memberNameInput.value, state.members);
    if (!res.ok) {
      showAlert(res.error, 'danger');
      return;
    }
    state.members.push(res.value);
    saveState(state);
    els.memberNameInput.value = '';
    renderAll();
    showAlert(`Added member "${res.value}".`, 'success');
  }

  function handleRemoveMember(member) {
    const usedInExpense = state.expenses.some(
      (exp) => exp.paidBy === member || (exp.customSplits && exp.customSplits[member] > 0)
    );
    if (usedInExpense) {
      showAlert(`Cannot remove "${member}" while they are part of an existing expense.`, 'danger');
      return;
    }
    state.members = state.members.filter((m) => m !== member);
    saveState(state);
    renderAll();
    showAlert(`Removed member "${member}".`, 'warning');
  }

  function handleAddExpense(e) {
    e.preventDefault();
    const splitType = els.splitCustom.checked ? 'custom' : 'equal';
    let customSplits = null;

    if (splitType === 'custom') {
      customSplits = {};
      els.customSplitInputs.querySelectorAll('input[data-member]').forEach((inp) => {
        customSplits[inp.dataset.member] = inp.value === '' ? 0 : Number(inp.value);
      });
    }

    const res = validateExpense(
      {
        description: els.expenseDesc.value,
        amount: els.expenseAmount.value,
        taxTipPercent: els.expenseTaxTip.value,
        paidBy: els.expensePaidBy.value,
        category: els.expenseCategory.value,
        splitType,
        customSplits
      },
      state.members
    );

    if (!res.ok) {
      showAlert(res.error, 'danger');
      return;
    }

    state.expenses.push(res.expense);
    saveState(state);

    els.expenseDesc.value = '';
    els.expenseAmount.value = '';
    els.expenseTaxTip.value = '0';
    els.splitEqual.checked = true;
    renderAll();
    showAlert(`Added expense "${res.expense.description}".`, 'success');
  }

  function handleDeleteExpense(id) {
    const target = state.expenses.find((e) => e.id === id);
    state.expenses = state.expenses.filter((e) => e.id !== id);
    saveState(state);
    renderAll();
    if (target) {
      showAlert(`Deleted expense "${target.description}".`, 'warning');
    }
  }

  // Event listeners
  els.memberForm.addEventListener('submit', handleAddMember);
  els.expenseForm.addEventListener('submit', handleAddExpense);
  els.splitEqual.addEventListener('change', renderCustomSplitInputs);
  els.splitCustom.addEventListener('change', renderCustomSplitInputs);
  els.expenseAmount.addEventListener('input', updateCustomSplitStatus);

  els.loadSampleBtn.addEventListener('click', () => {
    state = cloneSampleData();
    saveState(state);
    renderAll();
    showAlert('Sample trip data loaded (Rahul, Priya, Arjun, Sneha).', 'success');
  });

  els.clearAllBtn.addEventListener('click', () => {
    state = { members: [], expenses: [] };
    saveState(state);
    renderAll();
    showAlert('Cleared all members and expenses.', 'info');
  });

  renderAll();
})();
