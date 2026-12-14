import { getCategory, getSubcategory } from '../data/categories';
import type { Expense } from '../types';
import { useI18n } from '../i18n';

type ExpenseListProps = {
  expenses: Expense[];
  onEditExpense: (id: string) => void;
  onRemoveExpense: (id: string) => void;
};

export function ExpenseList({ expenses, onEditExpense, onRemoveExpense }: ExpenseListProps) {
  const { t, currency, categoryLabel, subcategoryLabel, locale } = useI18n();
  if (!expenses.length) {
    return (
      <section className="panel empty-state">
        <span>🧾</span>
        <h2>{t('noExpenses')}</h2>
        <p>{t('noExpensesText')}</p>
      </section>
    );
  }

  return (
    <section className="panel expense-list">
      <div className="section-title">
        <span>🧾</span>
        <div>
          <p>{t('monthlyExpenses')}</p>
          <strong>{t('itemsRegistered', { count: expenses.length })}</strong>
        </div>
      </div>

      <div className="expense-list__items">
        {expenses.map((expense) => {
          const category = getCategory(expense.category);
          const subcategory = getSubcategory(expense.category, expense.subcategory);
          const label = subcategory
            ? `${categoryLabel(expense.category)} • ${subcategoryLabel(expense.category, expense.subcategory)}`
            : categoryLabel(expense.category);
          const expenseDate = new Date(expense.createdAt).toLocaleDateString(locale);
          const isInstallment = expense.installments && expense.installments > 1;
          const installmentNumber = isInstallment ? (expenses.filter((e) => e.installmentGroupId === expense.installmentGroupId &&
                                                                              new Date(e.createdAt) <= new Date(expense.createdAt)).length) : undefined;

          return (
            <article className="expense-item" key={expense.id}>
              <div className={`expense-item__emoji ${category.gradient}`}>{subcategory?.icon ?? category.icon}</div>
              <div className="expense-item__content">
                <strong>
                  {expense.title}
                  {isInstallment && <span style={{ marginLeft: '8px', fontSize: '0.85em', opacity: 0.7 }}>({installmentNumber}/{expense.installments})</span>}
                </strong>
                <span>{label}</span>
                <span className="expense-item__date">{expenseDate}</span>
              </div>
              <div className="expense-item__amount">
                <strong>{currency(expense.amount)}</strong>
                <div className="expense-item__actions">
                  <button
                    className="expense-edit-button"
                    type="button"
                    onClick={() => onEditExpense(expense.id)}
                    aria-label={t('editExpenseNamed', { name: expense.title })}
                  >
                    {t('edit')}
                  </button>
                  <button type="button" onClick={() => onRemoveExpense(expense.id)} aria-label={t('removeExpense', { name: expense.title })}>
                    {t('remove')}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
