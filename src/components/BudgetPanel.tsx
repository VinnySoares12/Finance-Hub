import { useMemo, useState } from 'react';
import { categories } from '../data/categories';
import { useI18n } from '../i18n';
import type { CategoryKey, Expense } from '../types';
import { MoneyInput } from './MoneyInput';

type BudgetPanelProps = {
  monthLabel: string;
  expenses: Expense[];
  budgets: Record<CategoryKey, number>;
  onBudgetChange: (categoryKey: CategoryKey, amount: number) => void;
};

export function BudgetPanel({ monthLabel, expenses, budgets, onBudgetChange }: BudgetPanelProps) {
  const { t, currency, categoryLabel } = useI18n();
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const spendingByCategory = useMemo(() => {
    const totals: Record<CategoryKey, number> = {};

    for (const expense of expenses) {
      totals[expense.category] = (totals[expense.category] ?? 0) + expense.amount;
    }

    return totals;
  }, [expenses]);

  const budgetedCategories = categories.filter((category) => (budgets[category.key] ?? 0) > 0);

  return (
    <section className="panel budget-panel">
      <div className="section-title">
        <span>🎯</span>
        <div>
          <p>{t('monthlyBudgets')}</p>
          <strong>{t('monthlyBudgetsSubtitle', { month: monthLabel })}</strong>
        </div>
      </div>

      {budgetedCategories.length ? (
        <div className="budget-panel__progress-list">
          {budgetedCategories.map((category) => {
            const budget = budgets[category.key];
            const spent = spendingByCategory[category.key] ?? 0;
            const budgetCents = Math.round(budget * 100);
            const spentCents = Math.round(spent * 100);
            const ratio = spentCents / budgetCents;
            const percentage = Math.round(ratio * 100);
            const status = ratio > 1
              ? 'is-over'
              : ratio === 1
                ? 'is-limit'
                : ratio >= 0.8
                  ? 'is-warning'
                  : 'is-on-track';
            const statusLabel = ratio > 1
              ? t('budgetExceeded')
              : ratio === 1
                ? t('budgetLimitReached')
                : ratio >= 0.8
                  ? t('budgetWarning')
                  : t('budgetOnTrack');

            return (
              <article className={`budget-progress ${status}`} key={category.key}>
                <div className="budget-progress__topline">
                  <strong>
                    <span>{category.icon}</span>
                    {categoryLabel(category.key)}
                  </strong>
                  <small>{currency(spent)} / {currency(budget)}</small>
                </div>
                <div
                  className="budget-progress__track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(percentage, 100)}
                  aria-label={t('budgetProgressFor', {
                    category: categoryLabel(category.key),
                    percent: String(percentage)
                  })}
                >
                  <i style={{ width: `${Math.min(ratio * 100, 100)}%` }} />
                </div>
                <span className="budget-progress__status">
                  {statusLabel} · {percentage}%
                </span>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="muted-text">{t('noBudgets')}</p>
      )}

      <button
        className="ghost-button budget-panel__toggle"
        type="button"
        aria-expanded={isEditorOpen}
        onClick={() => setIsEditorOpen((current) => !current)}
      >
        {t(isEditorOpen ? 'closeBudgets' : 'manageBudgets')}
      </button>

      {isEditorOpen ? (
        <div className="budget-editor">
          {categories.map((category) => (
            <div className="budget-editor__item" key={category.key}>
              <strong className="budget-editor__category">
                <span>{category.icon}</span>
                {categoryLabel(category.key)}
              </strong>
              <label>
                {t('budgetLimit')}
                <MoneyInput
                  value={budgets[category.key] ?? 0}
                  onValueChange={(amount) => onBudgetChange(category.key, amount)}
                  placeholder={t('budgetNoLimit')}
                />
              </label>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
