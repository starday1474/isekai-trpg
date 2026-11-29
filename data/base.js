// data/base.js — 데이터: 능력치 이름, 적 등급 기본표.
export const STATS=["힘","민첩","체력","지능","지혜","매력","속도","행운"];
const SHORT={힘:"힘",민첩:"민",체력:"체",지능:"지",지혜:"혜",매력:"매",속도:"속",행운:"운"};
export const TIERS={일반인:{hp:"1D8",atk:12,eva:11,dmg:"1D4",dr:0,spd:"1D6+3",c:false},하급:{hp:"2D8+2",atk:14,eva:13,dmg:"1D6+2",dr:1,spd:"1D6+5",c:false},중급:{hp:"6D8+12",atk:15,eva:14,dmg:"2D6+3",dr:1,spd:"1D6+6",c:false},상급:{hp:"12D10+36",atk:17,eva:15,dmg:"2D8+4",dr:2,spd:"1D8+8",c:true},정예:{hp:"18D10+72",atk:19,eva:17,dmg:"2D10+5",dr:3,spd:"1D10+10",c:true},전설:{hp:"28D12+168",atk:23,eva:19,dmg:"3D10+8",dr:4,spd:"1D10+14",c:true}};
