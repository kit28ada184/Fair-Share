# FairShare — split expenses, keep things fair

A small browser app that answers the one question every roommate/trip group argument comes down to: **who actually owes who?**

Add your group, log expenses as they happen, and FairShare works out the minimum number of payments needed to settle up — no spreadsheet, no mental math.

## Why this exists

Splitting group expenses fairly gets confusing fast once people pay for different things and not everyone splits every item evenly. FairShare tracks each expense individually — who paid, what it was for, its category, and who it should be split between — then simplifies everything down to a short list of "X pays Y" transactions using a greedy debt-settlement algorithm, instead of everyone paying everyone back individually.

## Features

- Add/remove people on the fly, and pick which person you are to see your personal balance
- Log expenses with a description, amount, payer, category, and a custom split (not everyone has to be in on every expense)
- Automatic settlement calculation that minimizes the number of payments required
- A "Pay via UPI" button that builds a real UPI deep link from a saved UPI ID, plus a copy-to-clipboard shortcut for the ID
- Expense summary card with running totals, and a "your balance vs. group balance" breakdown
- State persists in `localStorage`, so refreshing the page doesn't lose the tab
- Fully responsive, keyboard accessible, no build step or dependencies

## How the settlement math works

1. For each expense, the payer is credited the full amount and each person in the split is debited their share.
2. This produces a net balance per person (positive = owed money, negative = owes money).
3. The app repeatedly matches the largest creditor with the largest debtor and settles as much of that pair as possible, until every balance is zero.

This greedy approach keeps the number of actual payments close to the minimum possible, rather than the naive approach of settling every expense independently.

## Tech stack

Plain HTML, CSS, and JavaScript — no frameworks or build tools. Chosen deliberately to keep the project dependency-free and easy to read end-to-end in a single sitting.