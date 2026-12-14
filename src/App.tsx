import { useEffect, useMemo, useRef, useState } from 'react';
import { AccountMenu } from './components/AccountMenu';
import { BudgetPanel } from './components/BudgetPanel';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { ExpenseForm } from './components/ExpenseForm';
import { ExpenseList } from './components/ExpenseList';
import { FinanceHero } from './components/FinanceHero';
import { MetricCard } from './components/MetricCard';
import { MoneyInput } from './components/MoneyInput';
import { MonthMenu } from './components/MonthMenu';
import { LanguageSelector } from './components/LanguageSelector';
import { useFinanceState } from './hooks/useFinanceState';
import { useI18n } from './i18n';
import { exportExpensesToExcel } from './utils/formatters';
import { uuid } from './utils/id';
import { getSubcategory } from './data/categories';
import type { CategoryKey, Expense, ExpenseUpdate, PaymentMethod, SubcategoryKey } from './types';

const now = new Date();
const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const availableYears = Array.from({ length: 14 }, (_, index) => now.getFullYear() - 3 + index);

// month e' 1-indexado (1=Janeiro..12=Dezembro), ao contrario do Date do JS.
const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

// Dia real a usar num createdAt: o do vencimento escolhido (se houver) ou o
// de hoje, sempre limitado ao numero de dias que o mes de destino realmente
// tem (ex.: hoje dia 31 lancado num mes de 30 dias vira dia 30).
const resolveExpenseDay = (dueDate: string, targetYear: number, targetMonth: number) => {
  const sourceDay = dueDate ? Number(dueDate.slice(8, 10)) : new Date().getDate();
  return Math.min(sourceDay, daysInMonth(targetYear, targetMonth));
};

const getMonthsForYear = (year: number, locale: string) => (
  Array.from({ length: 12 }, (_, monthIndex) => {
    const date = new Date(year, monthIndex, 1);

    return {
      key: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      label: date.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
    };
  })
);

function App() {
  const { locale, t, currency, percent, categoryLabel, subcategoryLabel } = useI18n();
  const [finance, setFinance, syncStatus] = useFinanceState();
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);
  const [isMonthMenuOpen, setIsMonthMenuOpen] = useState(false);
  const [goalDraftName, setGoalDraftName] = useState('');
  const [goalDraftAmount, setGoalDraftAmount] = useState(0);
  const [goalDraftInitialSaved, setGoalDraftInitialSaved] = useState(0);
  const [goalError, setGoalError] = useState('');
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const expenseFormRef = useRef<HTMLFormElement>(null);

  // Os rascunhos da meta não podem mais ser semeados no useState inicial: o
  // estado agora chega do Supabase depois da primeira renderização.
  useEffect(() => {
    setGoalDraftName(finance.goalName ?? '');
    setGoalDraftAmount(finance.goalAmount ?? 0);
    setGoalDraftInitialSaved(finance.initialSaved ?? 0);
  }, [finance.goalName, finance.goalAmount, finance.initialSaved]);

  const months = useMemo(
    () => getMonthsForYear(Number(selectedMonth.slice(0, 4)), locale),
    [selectedMonth, locale]
  );
  const monthlySavings = finance.monthlySavings ?? {};
  const monthlySalaries = finance.monthlySalaries ?? {};
  const monthlySavingsRates = finance.monthlySavingsRates ?? {};
  const selectedMonthSalary = monthlySalaries[selectedMonth] ?? finance.salary;
  const selectedMonthSavingsRate = monthlySavingsRates[selectedMonth] ?? finance.savingsPercent;
  const monthlyCategoryBudgets = finance.monthlyCategoryBudgets ?? {};
  const selectedMonthBudgets = monthlyCategoryBudgets[selectedMonth] ?? {};
  const selectedMonthSaved = monthlySavings[selectedMonth] ?? 0;
  const selectedMonthLabel = months.find((month) => month.key === selectedMonth)?.label ?? '';
  const editingExpense = finance.expenses.find((expense) => expense.id === editingExpenseId) ?? null;

  const totalSaved = useMemo(
    () => (finance.initialSaved ?? 0) + Object.values(monthlySavings).reduce((sum, value) => sum + Math.max(value, 0), 0),
    [monthlySavings, finance.initialSaved]
  );

  const selectedMonthExpenses = useMemo(
    () => finance.expenses.filter((expense) => expense.createdAt.slice(0, 7) === selectedMonth),
    [finance.expenses, selectedMonth]
  );

  const totalExpenses = useMemo(
    () => selectedMonthExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    [selectedMonthExpenses]
  );

  const plannedSavings = useMemo(
    () => Math.max(selectedMonthSalary * (selectedMonthSavingsRate / 100), 0),
    [selectedMonthSalary, selectedMonthSavingsRate]
  );

  const remainingAmount = useMemo(
    () => selectedMonthSalary - selectedMonthSaved - totalExpenses,
    [selectedMonthSalary, selectedMonthSaved, totalExpenses]
  );

  useEffect(() => {
    if (editingExpenseId) {
      expenseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [editingExpenseId]);

  useEffect(() => {
    setEditingExpenseId(null);
  }, [selectedMonth]);

  const handleSalaryChange = (value: number) => {
    setFinance((current) => ({
      ...current,
      salary: value,
      monthlySalaries: {
        ...(current.monthlySalaries ?? {}),
        [selectedMonth]: value
      }
    }));
  };

  const handleSavingsChange = (value: string) => {
    const nextValue = Math.min(Math.max(Number(value), 0), 100);
    setFinance((current) => ({
      ...current,
      monthlySavingsRates: {
        ...(current.monthlySavingsRates ?? {}),
        [selectedMonth]: nextValue
      }
    }));
  };

  const handleMonthSavedChange = (value: number) => {
    setFinance((current) => ({
      ...current,
      monthlySavings: {
        ...(current.monthlySavings ?? {}),
        [selectedMonth]: value
      }
    }));
  };

  const handleCategoryBudgetChange = (categoryKey: CategoryKey, amount: number) => {
    const normalizedAmount = Math.max(Math.round((amount + Number.EPSILON) * 100) / 100, 0);

    setFinance((current) => {
      const currentMonthBudgets = current.monthlyCategoryBudgets?.[selectedMonth] ?? {};
      if (
        (normalizedAmount > 0 && currentMonthBudgets[categoryKey] === normalizedAmount) ||
        (normalizedAmount === 0 && !(categoryKey in currentMonthBudgets))
      ) {
        return current;
      }

      const nextMonthBudgets = { ...currentMonthBudgets };
      if (normalizedAmount > 0) {
        nextMonthBudgets[categoryKey] = normalizedAmount;
      } else {
        delete nextMonthBudgets[categoryKey];
      }

      const nextMonthlyCategoryBudgets = { ...(current.monthlyCategoryBudgets ?? {}) };
      if (Object.keys(nextMonthBudgets).length) {
        nextMonthlyCategoryBudgets[selectedMonth] = nextMonthBudgets;
      } else {
        delete nextMonthlyCategoryBudgets[selectedMonth];
      }

      return {
        ...current,
        monthlyCategoryBudgets: nextMonthlyCategoryBudgets
      };
    });
  };

  const handleSaveGoal = () => {
    const name = goalDraftName.trim();

    if (!name || goalDraftAmount <= 0) {
      setGoalError(t('goalError'));
      return;
    }

    setFinance((current) => ({
      ...current,
      goalName: name,
      goalAmount: goalDraftAmount,
      initialSaved: goalDraftInitialSaved
    }));
    setGoalError('');
  };

  const handleDeleteGoal = () => {
    setFinance((current) => ({
      ...current,
      goalName: '',
      goalAmount: 0,
      initialSaved: 0
    }));
    setGoalDraftName('');
    setGoalDraftAmount(0);
    setGoalDraftInitialSaved(0);
    setGoalError('');
  };

  const handleAddExpense = (title: string, amount: number, category: CategoryKey, subcategory: SubcategoryKey, paymentMethod: PaymentMethod, installments: number, dueDate: string) => {
    const expensesToAdd: Expense[] = [];
    const installmentGroupId = uuid();

    if (paymentMethod === 'credit' && installments > 1) {
      const installmentAmount = amount / installments;

      const [currentYear, currentMonth] = selectedMonth.split('-').map(Number);
      let startMonth = currentMonth;
      let startYear = currentYear;

      if (dueDate) {
        const [dueYear, dueMonth] = dueDate.split('-').map(Number);
        startMonth = dueMonth;
        startYear = dueYear;
      } else {
        startMonth = currentMonth + 1;
        if (startMonth > 12) {
          startMonth -= 12;
          startYear += 1;
        }
      }

      for (let i = 0; i < installments; i++) {
        let targetMonth = startMonth + i;
        let targetYear = startYear;

        while (targetMonth > 12) {
          targetMonth -= 12;
          targetYear += 1;
        }

        const monthKey = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
        const day = resolveExpenseDay(dueDate, targetYear, targetMonth);

        const expense: Expense = {
          id: uuid(),
          title,
          amount: installmentAmount,
          category,
          subcategory,
          paymentMethod,
          installments: i === 0 ? installments : undefined,
          installmentGroupId,
          dueDate: dueDate ? dueDate : undefined,
          createdAt: `${monthKey}-${String(day).padStart(2, '0')}T12:00:00.000Z`
        };

        expensesToAdd.push(expense);
      }
    } else {
      const createdAtMonth = dueDate ? dueDate.slice(0, 7) : selectedMonth;
      const [createdAtYear, createdAtMonthNum] = createdAtMonth.split('-').map(Number);
      const day = resolveExpenseDay(dueDate, createdAtYear, createdAtMonthNum);

      const expense: Expense = {
        id: uuid(),
        title,
        amount,
        category,
        subcategory,
        paymentMethod,
        dueDate: dueDate ? dueDate : undefined,
        createdAt: `${createdAtMonth}-${String(day).padStart(2, '0')}T12:00:00.000Z`
      };

      expensesToAdd.push(expense);
    }

    setFinance((current) => ({
      ...current,
      expenses: [...expensesToAdd, ...current.expenses]
    }));
  };

  const handleRemoveExpense = (id: string) => {
    if (editingExpenseId === id) setEditingExpenseId(null);
    setFinance((current) => ({
      ...current,
      expenses: current.expenses.filter((expense) => expense.id !== id)
    }));
  };

  const handleUpdateExpense = (id: string, update: ExpenseUpdate) => {
    setFinance((current) => ({
      ...current,
      expenses: current.expenses.map((expense) =>
        expense.id === id ? { ...expense, ...update } : expense
      )
    }));
    setEditingExpenseId(null);
  };

  const handleReset = () => {
    setEditingExpenseId(null);
    setFinance((current) => {
      const nextMonthlySavings = { ...(current.monthlySavings ?? {}) };
      const nextMonthlySalaries = { ...(current.monthlySalaries ?? {}) };
      const nextMonthlySavingsRates = { ...(current.monthlySavingsRates ?? {}) };
      const nextMonthlyCategoryBudgets = { ...(current.monthlyCategoryBudgets ?? {}) };
      delete nextMonthlySavings[selectedMonth];
      delete nextMonthlySalaries[selectedMonth];
      delete nextMonthlySavingsRates[selectedMonth];
      delete nextMonthlyCategoryBudgets[selectedMonth];

      return {
        ...current,
        monthlySalaries: nextMonthlySalaries,
        monthlySavingsRates: nextMonthlySavingsRates,
        monthlySavings: nextMonthlySavings,
        monthlyCategoryBudgets: nextMonthlyCategoryBudgets,
        expenses: current.expenses.filter((expense) => expense.createdAt.slice(0, 7) !== selectedMonth)
      };
    });
  };

  const handleSelectYear = (year: number) => {
    const month = selectedMonth.slice(5, 7);
    setSelectedMonth(`${year}-${month}`);
  };

  const handleExportExpenses = () => {
    void exportExpensesToExcel({
      expenses: selectedMonthExpenses,
      monthLabel: selectedMonthLabel,
      monthKey: selectedMonth,
      locale,
      labels: {
        reportTitle: t('expenseReport'),
        date: t('exportDate'),
        description: t('expenseName'),
        category: t('category'),
        amount: t('value'),
        total: t('exportTotal'),
        empty: t('noExpenses')
      },
      getCategoryLabel: (expense) => {
        const subcategory = getSubcategory(expense.category, expense.subcategory);
        return subcategory
          ? `${categoryLabel(expense.category)} • ${subcategoryLabel(expense.category, expense.subcategory)}`
          : categoryLabel(expense.category);
      }
    }).catch((error: unknown) => {
      console.error('[export] falha ao gerar arquivo do Excel', error);
    });
  };

  return (
    <>
      <MonthMenu
        isOpen={isMonthMenuOpen}
        months={months}
        years={availableYears}
        selectedMonth={selectedMonth}
        monthlySavings={monthlySavings}
        expenseCount={selectedMonthExpenses.length}
        onToggle={() => setIsMonthMenuOpen((current) => !current)}
        onClose={() => setIsMonthMenuOpen(false)}
        onSelectMonth={setSelectedMonth}
        onSelectYear={handleSelectYear}
        onExportExpenses={handleExportExpenses}
      />

      <main className="app-shell">
        <div className="top-bar">
          <AccountMenu syncStatus={syncStatus} />
          <LanguageSelector />
        </div>

        <div className="selected-month-chip">
          <span>{t('selectedMonth')}</span>
          <strong>{selectedMonthLabel}</strong>
        </div>

        <FinanceHero
          plannedSavings={plannedSavings}
          selectedMonthSaved={selectedMonthSaved}
          totalSaved={totalSaved}
          goalName={finance.goalName ?? ''}
          goalAmount={finance.goalAmount ?? 0}
        />

        <section className="controls-grid">
          <div className="panel finance-controls">
            <div className="section-title">
              <span>⚙️</span>
              <div>
                <p>{t('planning', { month: selectedMonthLabel })}</p>
                <strong>{t('planResult')}</strong>
              </div>
            </div>

            <label>
              {t('salary')}
              <MoneyInput
                value={selectedMonthSalary}
                onValueChange={handleSalaryChange}
                placeholder="Ex: 5000"
              />
              <small className="monthly-value-hint">{t('monthlySalaryHint')}</small>
            </label>

            <label>
              {t('savingsIntent', { percent: percent(selectedMonthSavingsRate) })}
              <input
                className="range-input"
                type="range"
                min="0"
                max="100"
                value={selectedMonthSavingsRate}
                onChange={(event) => handleSavingsChange(event.target.value)}
              />
              <small className="monthly-value-hint">{t('monthlySavingsRateHint')}</small>
            </label>

            <div className="savings-plan">
              <div>
                <span>{t('plannedMonth')}</span>
                <strong>{currency(plannedSavings)}</strong>
              </div>
              <label>
                {t('actuallySaved')}
                <MoneyInput
                  value={selectedMonthSaved}
                  onValueChange={handleMonthSavedChange}
                  placeholder="Ex: 1000"
                />
              </label>
            </div>

            <div className="goal-editor">
              <div className="goal-fields">
                <label>
                  {t('personalGoal')}
                  <input
                    value={goalDraftName}
                    onChange={(event) => setGoalDraftName(event.target.value)}
                    placeholder={t('goalPlaceholder')}
                    maxLength={42}
                  />
                </label>

                <label>
                  {t('goalValue')}
                  <MoneyInput
                    value={goalDraftAmount}
                    onValueChange={setGoalDraftAmount}
                    placeholder="Ex: 20000"
                  />
                </label>

                <label title={t('initialSavedHint')}>
                  {t('initialSaved')}
                  <MoneyInput
                    value={goalDraftInitialSaved}
                    onValueChange={setGoalDraftInitialSaved}
                    placeholder="Ex: 100000"
                  />
                </label>
              </div>

              {goalError ? <p className="form-error goal-error">{goalError}</p> : null}

              <div className="goal-actions">
                <button className="goal-button" type="button" onClick={handleSaveGoal}>
                  {finance.goalName && finance.goalAmount > 0 ? t('updateGoal') : t('addGoal')}
                </button>

                {finance.goalName || finance.goalAmount > 0 ? (
                  <button className="goal-delete-button" type="button" onClick={handleDeleteGoal}>
                    {t('deleteGoal')}
                  </button>
                ) : null}
              </div>
            </div>

            <button className="ghost-button" type="button" onClick={handleReset}>
              {t('reset')}
            </button>
          </div>

          <ExpenseForm
            formRef={expenseFormRef}
            editingExpense={editingExpense}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onCancelEdit={() => setEditingExpenseId(null)}
          />
        </section>

        <section className="metrics-grid" aria-label={t('summary')}>
          <MetricCard label={t('salaryMetric')} value={selectedMonthSalary} icon="💼" eyebrow={t('income')} tone="positive" />
          <MetricCard label={t('savedMonth')} value={selectedMonthSaved} icon="🏦" eyebrow={selectedMonthLabel} tone="neutral" />
          <MetricCard label={t('totalSaved')} value={totalSaved} icon="🎯" eyebrow={t('goal')} tone="positive" />
          <MetricCard
            label={t('remainingMonth')}
            value={remainingAmount}
            icon={remainingAmount >= 0 ? '🟢' : '🔴'}
            eyebrow={t('free')}
            tone={remainingAmount >= 0 ? 'positive' : 'negative'}
          />
        </section>

        <section className="content-grid">
          <ExpenseList
            expenses={selectedMonthExpenses}
            onEditExpense={setEditingExpenseId}
            onRemoveExpense={handleRemoveExpense}
          />
          <CategoryBreakdown expenses={selectedMonthExpenses} totalExpenses={totalExpenses} />
          <BudgetPanel
            monthLabel={selectedMonthLabel}
            expenses={selectedMonthExpenses}
            budgets={selectedMonthBudgets}
            onBudgetChange={handleCategoryBudgetChange}
          />
        </section>

        <footer className="site-footer">
          <span>© {new Date().getFullYear()} Finance Hub. {t('rights')}</span>
          <strong>{t('madeBy')}</strong>
        </footer>
      </main>
    </>
  );
}

export default App;
