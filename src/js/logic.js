
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ExpenseLogic = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  const EPSILON = 0.01;

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function formatINR(amount) {
    const val = round2(amount);
    const abs = Math.abs(val);
    const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
    return '₹' + abs.toLocaleString('en-IN', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2
    });
  }

  function formatSignedINR(amount) {
    const val = round2(amount);
    if (Math.abs(val) < EPSILON) return '₹0';
    return (val > 0 ? '+' : '-') + formatINR(val);
  }

  function validateMemberName(name, existingMembers) {
    const trimmed = String(name || '').trim();
    if (!trimmed) {
      return { ok: false, error: 'Member name cannot be empty.' };
    }
    if (/\d/.test(trimmed)) {
      return { ok: false, error: 'Member name cannot contain numbers.' };
    }
    if (!/^[\p{L}\s.'-]+$/u.test(trimmed) || !/\p{L}/u.test(trimmed)) {
      return { ok: false, error: 'Please enter a valid name using letters only.' };
    }
    const exists = existingMembers.some(
      (m) => m.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      return { ok: false, error: `Member "${trimmed}" already exists.` };
    }
    return { ok: true, value: trimmed };
  }

  function validateExpense(input, members) {
    if (!members || members.length === 0) {
      return { ok: false, error: 'Add at least one group member first.' };
    }

    const description = String(input.description || '').trim();
    if (!description) {
      return { ok: false, error: 'Expense description is required.' };
    }

    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'Amount must be a positive number greater than 0.' };
    }

    const taxTipPercent = input.taxTipPercent === '' || input.taxTipPercent == null
      ? 0
      : Number(input.taxTipPercent);
    if (!Number.isFinite(taxTipPercent) || taxTipPercent < 0) {
      return { ok: false, error: 'Tax / Tip % cannot be negative.' };
    }

    if (!members.includes(input.paidBy)) {
      return { ok: false, error: 'Please select a valid member who paid.' };
    }

    const category = String(input.category || 'Other').trim() || 'Other';
    const splitType = input.splitType === 'custom' ? 'custom' : 'equal';
    let customSplits = null;

    if (splitType === 'custom') {
      customSplits = {};
      let sum = 0;
      for (const m of members) {
        const share = Number(input.customSplits && input.customSplits[m]);
        if (!Number.isFinite(share) || share < 0) {
          return { ok: false, error: `Custom split for ${m} cannot be negative or invalid.` };
        }
        customSplits[m] = round2(share);
        sum += customSplits[m];
      }
      if (Math.abs(round2(sum) - round2(amount)) > EPSILON) {
        return {
          ok: false,
          error: `Custom splits (${formatINR(sum)}) must add up to the base amount (${formatINR(amount)}).`
        };
      }
    }

    return {
      ok: true,
      expense: {
        id: input.id || String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7),
        description,
        amount: round2(amount),
        taxTipPercent: round2(taxTipPercent),
        paidBy: input.paidBy,
        category,
        splitType,
        customSplits
      }
    };
  }

  function calculateSummary(members, expenses) {
    const paidMap = new Map(members.map((m) => [m, 0]));
    const shareMap = new Map(members.map((m) => [m, 0]));

    let totalExpenses = 0;

    for (const exp of expenses) {
      const multiplier = 1 + (Number(exp.taxTipPercent) || 0) / 100;
      const totalWithTax = round2(exp.amount * multiplier);
      totalExpenses = round2(totalExpenses + totalWithTax);

      if (paidMap.has(exp.paidBy)) {
        paidMap.set(exp.paidBy, round2(paidMap.get(exp.paidBy) + totalWithTax));
      }

      if (exp.splitType === 'custom' && exp.customSplits) {
        for (const m of members) {
          const baseShare = Number(exp.customSplits[m]) || 0;
          const memberShare = round2(baseShare * multiplier);
          shareMap.set(m, round2(shareMap.get(m) + memberShare));
        }
      } else if (members.length > 0) {
        const equalShare = totalWithTax / members.length;
        for (const m of members) {
          shareMap.set(m, round2(shareMap.get(m) + equalShare));
        }
      }
    }

    const balances = members.map((member) => {
      const paid = round2(paidMap.get(member) || 0);
      const share = round2(shareMap.get(member) || 0);
      const balance = round2(paid - share);
      return { member, paid, share, balance };
    });

    const perPersonShare = members.length > 0 ? round2(totalExpenses / members.length) : 0;
    const settlements = generateSettlements(balances);

    return {
      totalExpenses,
      perPersonShare,
      balances,
      settlements
    };
  }

  function generateSettlements(balances) {
    const creditors = balances
      .filter((b) => b.balance > EPSILON)
      .map((b) => ({ member: b.member, amount: round2(b.balance) }));

    const debtors = balances
      .filter((b) => b.balance < -EPSILON)
      .map((b) => ({ member: b.member, amount: round2(Math.abs(b.balance)) }));

    const settlements = [];

    while (creditors.length > 0 && debtors.length > 0) {
      creditors.sort((a, b) => b.amount - a.amount);
      debtors.sort((a, b) => b.amount - a.amount);

      const creditor = creditors[0];
      const debtor = debtors[0];
      const transfer = round2(Math.min(creditor.amount, debtor.amount));

      if (transfer >= EPSILON) {
        settlements.push({
          from: debtor.member,
          to: creditor.member,
          amount: transfer
        });
      }

      creditor.amount = round2(creditor.amount - transfer);
      debtor.amount = round2(debtor.amount - transfer);

      if (creditor.amount < EPSILON) creditors.shift();
      if (debtor.amount < EPSILON) debtors.shift();
    }

    return settlements;
  }

  const SAMPLE_DATA = {
    members: ['Rahul', 'Priya', 'Arjun', 'Sneha'],
    expenses: [
      { id: 'sample-1', description: 'Hotel', amount: 4000, taxTipPercent: 0, paidBy: 'Rahul', category: 'Hotel', splitType: 'equal', customSplits: null },
      { id: 'sample-2', description: 'Food', amount: 2000, taxTipPercent: 0, paidBy: 'Priya', category: 'Food', splitType: 'equal', customSplits: null },
      { id: 'sample-3', description: 'Cab', amount: 1000, taxTipPercent: 0, paidBy: 'Arjun', category: 'Transport', splitType: 'equal', customSplits: null },
      { id: 'sample-4', description: 'Tickets', amount: 1000, taxTipPercent: 0, paidBy: 'Rahul', category: 'Tickets', splitType: 'equal', customSplits: null }
    ]
  };

  return {
    round2,
    formatINR,
    formatSignedINR,
    validateMemberName,
    validateExpense,
    calculateSummary,
    generateSettlements,
    SAMPLE_DATA
  };
}));
