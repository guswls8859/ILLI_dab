// 플랜 이름 → 커스텀 모달 기본 사양 매핑
export const PLAN_DEFAULTS = {
  '스타터':       { cpu: 1, ram: 1, storage: 50,  addons: [] },
  '베이직':       { cpu: 1, ram: 2, storage: 50,  addons: [] },
  '스탠다드':     { cpu: 2, ram: 2, storage: 100, addons: [] },
  '프로':         { cpu: 2, ram: 4, storage: 100, addons: ['monitoring'] },
  '엔터프라이즈': { cpu: 4, ram: 4, storage: 500, addons: ['monitoring', 'manager'] },
}

export function defaultsFor(plan) {
  return PLAN_DEFAULTS[plan] || PLAN_DEFAULTS['스탠다드']
}
