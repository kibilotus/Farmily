/**
 * 창고에 있는 재료로 만들 수 있는 집밥 추천.
 * 외부 API 없이 동작하는 간단한 규칙 기반 추천이며,
 * 보유 재료 일치율 + 유통기한 임박 재료 활용도로 점수를 매깁니다.
 */
export const RECIPES = [
  { name: '김치볶음밥', icon: 'rice', slots: ['lunch', 'dinner'], ingredients: ['김치', '밥', '계란', '대파'] },
  { name: '된장찌개', icon: 'plate', slots: ['dinner'], ingredients: ['된장', '두부', '애호박', '감자', '양파'] },
  { name: '김치찌개', icon: 'plate', slots: ['dinner'], ingredients: ['김치', '돼지고기', '두부', '대파'] },
  { name: '계란말이', icon: 'egg', slots: ['breakfast', 'dinner'], ingredients: ['계란', '당근', '대파'] },
  { name: '제육볶음', icon: 'plate', slots: ['dinner'], ingredients: ['돼지고기', '고추장', '양파', '양배추'] },
  { name: '카레라이스', icon: 'rice', slots: ['lunch', 'dinner'], ingredients: ['카레', '감자', '당근', '양파', '밥'] },
  { name: '미역국', icon: 'plate', slots: ['breakfast', 'dinner'], ingredients: ['미역', '소고기', '참기름'] },
  { name: '떡볶이', icon: 'noodle', slots: ['lunch'], ingredients: ['떡', '고추장', '어묵', '대파'] },
  { name: '비빔밥', icon: 'rice', slots: ['lunch'], ingredients: ['밥', '계란', '시금치', '당근', '고추장'] },
  { name: '잔치국수', icon: 'noodle', slots: ['lunch'], ingredients: ['소면', '멸치', '애호박', '계란'] },
  { name: '부대찌개', icon: 'plate', slots: ['dinner'], ingredients: ['햄', '소시지', '김치', '두부', '라면'] },
  { name: '감자조림', icon: 'plate', slots: ['breakfast', 'dinner'], ingredients: ['감자', '간장', '설탕'] },
  { name: '콩나물국', icon: 'plate', slots: ['breakfast'], ingredients: ['콩나물', '대파', '마늘'] },
  { name: '오므라이스', icon: 'rice', slots: ['lunch'], ingredients: ['밥', '계란', '케첩', '양파', '당근'] },
  { name: '토마토 파스타', icon: 'noodle', slots: ['lunch', 'dinner'], ingredients: ['파스타', '토마토', '마늘', '양파'] },
  { name: '크림 파스타', icon: 'noodle', slots: ['lunch', 'dinner'], ingredients: ['파스타', '우유', '베이컨', '양파'] },
  { name: '두부김치', icon: 'plate', slots: ['dinner'], ingredients: ['두부', '김치', '돼지고기'] },
  { name: '어묵탕', icon: 'plate', slots: ['dinner'], ingredients: ['어묵', '무', '대파'] },
  { name: '소고기무국', icon: 'plate', slots: ['breakfast', 'dinner'], ingredients: ['소고기', '무', '대파'] },
  { name: '샌드위치', icon: 'plate', slots: ['breakfast'], ingredients: ['식빵', '계란', '햄', '양상추'] },
  { name: '볶음우동', icon: 'noodle', slots: ['lunch'], ingredients: ['우동', '양배추', '당근', '간장'] },
  { name: '닭볶음탕', icon: 'chicken', slots: ['dinner'], ingredients: ['닭고기', '감자', '당근', '양파', '고추장'] },
  { name: '시금치나물', icon: 'seedling', slots: ['breakfast', 'dinner'], ingredients: ['시금치', '참기름', '마늘'] },
  { name: '계란찜', icon: 'egg', slots: ['breakfast', 'dinner'], ingredients: ['계란', '대파'] },
  { name: '우유 시리얼', icon: 'milk', slots: ['breakfast'], ingredients: ['우유', '시리얼'] },
  { name: '토스트', icon: 'plate', slots: ['breakfast'], ingredients: ['식빵', '버터', '계란'] },
  { name: '생선구이', icon: 'fish', slots: ['dinner'], ingredients: ['고등어', '소금'] },
  { name: '잡채', icon: 'noodle', slots: ['dinner'], ingredients: ['당면', '시금치', '당근', '양파', '간장'] },
];

const normalize = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');

/** 재료 이름과 창고 물건 이름이 서로를 포함하면 보유한 것으로 본다 */
function hasIngredient(stockNames, ingredient) {
  const ing = normalize(ingredient);
  return stockNames.some((n) => n.includes(ing) || ing.includes(n));
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
}

/**
 * @param {Array<{name:string, quantity:number, expires_at:string|null}>} items 창고 재고
 * @param {{slot?:string, limit?:number}} options
 */
export function suggestMeals(items, { slot = null, limit = 3 } = {}) {
  const inStock = items.filter((i) => Number(i.quantity) > 0);
  const stockNames = inStock.map((i) => normalize(i.name));
  const urgent = new Set(
    inStock
      .filter((i) => {
        const d = daysUntil(i.expires_at);
        return d !== null && d <= 5;
      })
      .map((i) => normalize(i.name)),
  );

  const scored = RECIPES.map((recipe) => {
    const have = recipe.ingredients.filter((ing) => hasIngredient(stockNames, ing));
    const missing = recipe.ingredients.filter((ing) => !hasIngredient(stockNames, ing));
    const ratio = have.length / recipe.ingredients.length;
    const urgentHit = recipe.ingredients.filter((ing) => {
      const n = normalize(ing);
      return [...urgent].some((u) => u.includes(n) || n.includes(u));
    }).length;
    const slotBonus = slot && recipe.slots.includes(slot) ? 0.12 : 0;
    return {
      name: recipe.name,
      icon: recipe.icon,
      ingredients: recipe.ingredients,
      have,
      missing,
      urgentCount: urgentHit,
      score: Number((ratio + slotBonus + urgentHit * 0.2).toFixed(3)),
      reason:
        urgentHit > 0
          ? '유통기한이 얼마 안 남은 재료를 쓸 수 있어요'
          : ratio === 1
            ? '창고에 재료가 모두 있어요'
            : missing.length === 1
              ? `${missing[0]}만 더 있으면 돼요`
              : '재료 몇 가지만 더 사면 돼요',
    };
  })
    .filter((r) => r.have.length > 0)
    .sort((a, b) => b.score - a.score || a.missing.length - b.missing.length);

  return scored.slice(0, limit);
}
