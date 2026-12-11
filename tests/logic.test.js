const assert = require('assert');
const {
  formatINR,
  formatSignedINR,
  validateMemberName,
  validateExpense,
  calculateSummary,
  SAMPLE_DATA
} = require('../src/js/logic.js');

// 1. Sample input exact match with Expected UI Output
const sample = calculateSummary(SAMPLE_DATA.members, SAMPLE_DATA.expenses);
assert.strictEqual(sample.totalExpenses, 8000);
assert.strictEqual(sample.perPersonShare, 2000);

const byMember = Object.fromEntries(sample.balances.map((b) => [b.member, b]));
assert.deepStrictEqual(byMember.Rahul, { member: 'Rahul', paid: 5000, share: 2000, balance: 3000 });
assert.deepStrictEqual(byMember.Priya, { member: 'Priya', paid: 2000, share: 2000, balance: 0 });
assert.deepStrictEqual(byMember.Arjun, { member: 'Arjun', paid: 1000, share: 2000, balance: -1000 });
assert.deepStrictEqual(byMember.Sneha, { member: 'Sneha', paid: 0, share: 2000, balance: -2000 });

assert.strictEqual(sample.settlements.length, 2);
const settlementSet = new Map(sample.settlements.map((s) => [`${s.from}->${s.to}`, s.amount]));
assert.strictEqual(settlementSet.get('Sneha->Rahul'), 2000);
assert.strictEqual(settlementSet.get('Arjun->Rahul'), 1000);

// 2. Formatting checks
assert.strictEqual(formatINR(8000), '₹8,000');
assert.strictEqual(formatSignedINR(3000), '+₹3,000');
assert.strictEqual(formatSignedINR(-1000), '-₹1,000');
assert.strictEqual(formatSignedINR(0), '₹0');

// 3. Member validation (empty, numeric/invalid, & case-insensitive duplicate)
assert.strictEqual(validateMemberName('   ', []).ok, false);
assert.strictEqual(validateMemberName('1', []).ok, false);
assert.strictEqual(validateMemberName('123', []).ok, false);
assert.strictEqual(validateMemberName('Rahul1', []).ok, false);
assert.strictEqual(validateMemberName('---', []).ok, false);
assert.strictEqual(validateMemberName('rahul', ['Rahul']).ok, false);
assert.strictEqual(validateMemberName('Meera', ['Rahul']).ok, true);
assert.strictEqual(validateMemberName('Rahul Sharma', ['Priya']).ok, true);

// 4. Expense validation (negative amount, negative tax/tip, mismatched custom split)
const members = ['A', 'B'];
assert.strictEqual(
  validateExpense({ description: 'Dinner', amount: -500, paidBy: 'A', splitType: 'equal' }, members).ok,
  false
);
assert.strictEqual(
  validateExpense({ description: 'Dinner', amount: 500, taxTipPercent: -5, paidBy: 'A', splitType: 'equal' }, members).ok,
  false
);
assert.strictEqual(
  validateExpense({
    description: 'Dinner',
    amount: 500,
    paidBy: 'A',
    splitType: 'custom',
    customSplits: { A: 200, B: 200 }
  }, members).ok,
  false
);

// 5. Custom split + proportional Tax/Tip %
const customWithTax = validateExpense({
  description: 'Dinner',
  amount: 1000,
  taxTipPercent: 10,
  paidBy: 'A',
  category: 'Food',
  splitType: 'custom',
  customSplits: { A: 700, B: 300 }
}, members);
assert.strictEqual(customWithTax.ok, true);

const taxSummary = calculateSummary(members, [customWithTax.expense]);
// Total = 1100; A paid 1100, A share = 770, B share = 330 -> B owes A 330
assert.strictEqual(taxSummary.totalExpenses, 1100);
assert.strictEqual(taxSummary.balances[0].share, 770);
assert.strictEqual(taxSummary.balances[1].share, 330);
assert.deepStrictEqual(taxSummary.settlements, [{ from: 'B', to: 'A', amount: 330 }]);

console.log('All Smart Group Expense Splitter checks passed!');
