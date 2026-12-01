import { Router } from 'express';
import { getSetting, makeInviteCode, logActivity } from '../db.js';
import { requireMember, requireAdmin } from '../lib/auth.js';
import { wrap, str, oneOf, num } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();
router.use(requireMember);

function publicSettings(db) {
  return {
    villageName: getSetting(db, 'village_name', '우리들의 작은 시골마을'),
    motto: getSetting(db, 'motto', ''),
    address: getSetting(db, 'address', ''),
    addressRoad: getSetting(db, 'address_road', ''),
    lat: Number(getSetting(db, 'lat', '')) || null,
    lng: Number(getSetting(db, 'lng', '')) || null,
    requireApproval: getSetting(db, 'require_approval', 'true') !== 'false',
  };
}

router.get('/', wrap((req, res) => {
  const base = publicSettings(req.db);
  // 입장 코드는 이장님에게만 보여줍니다
  if (req.member.role === 'admin') base.inviteCode = getSetting(req.db, 'invite_code', '');
  res.json(base);
}));

/** 마을 공통 설정 변경 (이장 전용) */
router.patch('/', requireAdmin, wrap((req, res) => {
  const b = req.body ?? {};
  const changes = [];

  if (b.villageName !== undefined) {
    const v = str(b.villageName, { field: '마을 이름', max: 30 });
    req.setSetting('village_name', v, req.member.id);
    changes.push(`마을 이름을 '${v}'(으)로 바꿨어요`);
  }
  if (b.motto !== undefined) {
    const v = str(b.motto, { field: '가훈', max: 60 });
    req.setSetting('motto', v, req.member.id);
    changes.push(`마을 가훈을 '${v}'(으)로 바꿨어요`);
  }
  if (b.address !== undefined) {
    const addr = str(b.address, { field: '주소', max: 120, required: false }) ?? '';
    const road = str(b.addressRoad, { field: '도로명 주소', max: 120, required: false }) ?? '';
    const lat = num(b.lat, { field: '위도', min: -90, max: 90, fallback: null });
    const lng = num(b.lng, { field: '경도', min: -180, max: 180, fallback: null });
    req.setSetting('address', addr, req.member.id);
    req.setSetting('address_road', road, req.member.id);
    req.setSetting('lat', lat ?? '', req.member.id);
    req.setSetting('lng', lng ?? '', req.member.id);
    changes.push(addr ? `마을 주소를 '${addr}'(으)로 등록했어요` : '마을 주소를 지웠어요');
  }
  if (b.requireApproval !== undefined) {
    const v = b.requireApproval === true || b.requireApproval === 'true' ? 'true' : 'false';
    req.setSetting('require_approval', v, req.member.id);
    changes.push(v === 'true' ? '새 주민은 이장님 승인을 받도록 했어요' : '입장 코드만 맞으면 바로 입장하도록 했어요');
  }
  if (b.regenerateInviteCode) {
    req.setSetting('invite_code', makeInviteCode(), req.member.id);
    changes.push('마을 입장 코드를 새로 발급했어요');
  } else if (b.inviteCode !== undefined) {
    const v = str(b.inviteCode, { field: '입장 코드', max: 24 }).toUpperCase();
    req.setSetting('invite_code', v, req.member.id);
    changes.push('마을 입장 코드를 바꿨어요');
  }

  for (const summary of changes) {
    logActivity(req.db, { type: 'settings.updated', memberId: req.member.id, summary: `${req.member.name}님이 ${summary}`, icon: 'sign' });
  }
  broadcast('settings');
  if (changes.length) broadcast('activity');

  const out = publicSettings(req.db);
  out.inviteCode = getSetting(req.db, 'invite_code', '');
  res.json(out);
}));

export default router;
