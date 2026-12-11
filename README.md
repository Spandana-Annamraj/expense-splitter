# Smart Group Expense Splitter

## Project Purpose

Smart Group Expense Splitter is a lightweight client-side web application for tracking shared group or trip expenses, splitting costs either equally or with custom shares (including optional proportional tax/tip percentages), viewing individual balances, and calculating minimal settlement transfers.

## Features

- **Group Member Management**: Add and remove group members with case-insensitive duplicate checking and protection against removing members tied to existing expenses.
- **Equal & Custom Expense Splitting**: Record expenses with description, amount (₹), optional tax/tip %, payer, and category (`Hotel`, `Food`, `Transport`, `Tickets`, `Shopping`, `Other`), supporting both equal splits and per-member custom base shares with live total validation.
- **Trip Expense Dashboard**: Displays total group expenses and average per-person share.
- **Individual Balance Summary**: Shows each member's total paid, total share, and net balance (`+` owed / `-` owes).
- **Final Settlement**: Generates minimal transfers from debtors to creditors to settle all balances.
- **Expense History & Persistence**: Lists all recorded expenses with individual delete buttons, plus **Load Sample Data** and **Clear All** actions persisted automatically in browser `localStorage`.

## Technologies Used

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- Bootstrap 5.3.3 (via CDN)
- Browser `localStorage`
- Node.js (`assert` module for automated logic tests)

## Folder Structure

| Path | Description |
| --- | --- |
| `src/` | Frontend source directory |
| `src/index.html` | Main HTML page and UI layout |
| `src/css/` | Stylesheets directory |
| `src/css/style.css` | Custom styling for cards, tables, member chips, and balance states |
| `src/js/` | JavaScript source directory |
| `src/js/logic.js` | Core business logic (validation, formatting, summary calculation, settlement algorithm, sample data) |
| `src/js/app.js` | DOM rendering, event handling, and `localStorage` state management |
| `tests/` | Automated test suite directory |
| `tests/logic.test.js` | Node.js `assert` unit tests for `src/js/logic.js` |
| `package.json` | Project metadata and `npm test` script configuration |
| `package-lock.json` | Locked npm dependency manifest |
| `README.md` | Project documentation |

## How to Run

1. Open `src/index.html` directly in any modern web browser (for example, by double-clicking the file).
2. No build step or local server is required.

## How to Test

Run the Node.js unit test suite from the project root:

```bash
npm test
```

## Known Limitations

- Data is stored only in the browser's `localStorage` (not shared across devices or browsers, and cleared if browser storage is wiped).
- Equal splits use the current member list.

## Team Members and Contributions

| Name | Responsibility |
| --- | --- |
| A. Spandana | Add-member and add-expense forms, validation rules, custom-split inputs with the live "Remaining" check |
| J. Vaibhav | Share, paid and balance calculation, tax/tip handling, rounding, dashboard and balance table |
| P. Siri Chandana | Settlement algorithm, logic.test.js, keeping the logic separate from the UI so it can be tested in Node |
| G. Bhargava Ram | HTML and CSS layout, Bootstrap, localStorage, alerts, expense history, sample data, demo video |
