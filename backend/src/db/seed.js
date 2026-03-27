import { getDb, closeDb } from './database.js';
import { hashPassword } from '../middleware/auth.js';

const PRODUCTS = [
  { name:'Accounts', icon:'Ac', color:'#6366f1', criticality:'very-high', description:'Регистрация, авторизация, личный кабинет, защита персональных данных.', owner:'Трилогия / Маркетинг', roadmap_owner:'Даниил Рядинский',
    tasks:{
      product:[
        { name:'OAuth (VK, Google, Apple)', description:'Снизить барьер входа', confidence:100, money:1.8, audience:2000, reputation:1.5, impact:3, effort:22 },
        { name:'2FA через Telegram', description:'Альтернатива SMS-коду', confidence:80, money:0.4, audience:1200, reputation:1, impact:2, effort:12 },
      ],
      tech:[
        { name:'Рефакторинг модуля сессий', description:'Устаревший код блокирует фичи', frequency:12, applications:5, tech_confidence:3, tech_impact:2, product_score:45, tech_effort:20 },
      ],
      risk:[
        { name:'Утечка персональных данных', description:'Уязвимость в хранении токенов', damage:10, risk_confidence:3, risk_effort:8, time_to_trigger:3, urgency_coeff:2 },
        { name:'Нарушение 152-ФЗ', description:'Нет аудит-лога', damage:10, risk_confidence:1, risk_effort:5, time_to_trigger:6, urgency_coeff:1.5 },
      ]
    }
  },
  { name:'Distribution', icon:'Di', color:'#22c55e', criticality:'very-high', description:'Игровой центр Лесты, лончер, раздача патчей.', owner:'Трилогия / Maintenance', roadmap_owner:'Владимир Петров',
    tasks:{
      product:[
        { name:'Дифференциальные обновления', description:'Скачивать только изменённые блоки', confidence:100, money:4.0, audience:3000, reputation:2, impact:3, effort:35 },
      ],
      tech:[
        { name:'Миграция DMS на Go', description:'Python не справляется в пике', frequency:20, applications:8, tech_confidence:3, tech_impact:3, product_score:120, tech_effort:45 },
      ],
      risk:[
        { name:'SPOF: единственный инстанс LGC', description:'Падение = патч недоступен', damage:10, risk_confidence:1, risk_effort:15, time_to_trigger:12, urgency_coeff:1.5 },
      ]
    }
  },
  { name:'CS Portal', icon:'CS', color:'#f59e0b', criticality:'medium', description:'Центр поддержки игроков, тикетная система.', owner:'Customer Support', roadmap_owner:'Ирина Козлова',
    tasks:{
      product:[
        { name:'История игрока в тикете', description:'Быстрый доступ к профилю из HDE', confidence:100, money:0.3, audience:200, reputation:1, impact:2, effort:8 },
      ],
      tech:[], risk:[]
    }
  },
];

export async function seed(db) {
  // Clean
  db.exec('DELETE FROM approvals'); db.exec('DELETE FROM release_tasks');
  db.exec('DELETE FROM releases');  db.exec('DELETE FROM task_history');
  db.exec('DELETE FROM tasks');     db.exec('DELETE FROM products');
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('approvals','release_tasks','releases','task_history','tasks','products')");

  // Reset users except keep existing
  db.exec("DELETE FROM users");
  db.exec("DELETE FROM sqlite_sequence WHERE name='users'");

  const DEMO_USERS = [
    { email: 'admin@portfolio-os.local',    password: 'admin123',   name: 'Администратор',      role: 'admin' },
    { email: 'portfolio@portfolio-os.local', password: 'portfolio1', name: 'Владелец портфеля',  role: 'portfolio_owner' },
    { email: 'product@portfolio-os.local',   password: 'product1',  name: 'Владелец продукта',  role: 'product_owner' },
    { email: 'creator@portfolio-os.local',   password: 'creator1',  name: 'Инициатор задач',    role: 'task_creator' },
    { email: 'viewer@portfolio-os.local',    password: 'viewer123',  name: 'Наблюдатель',        role: 'viewer' },
  ];
  const insUser = db.prepare("INSERT INTO users (email,password_hash,name,role,active,email_verified) VALUES (?,?,?,?,1,1)");
  for (const u of DEMO_USERS) {
    insUser.run(u.email, await hashPassword(u.password), u.name, u.role);
  }

  const insP = db.prepare(`INSERT INTO products (name,description,icon,color,criticality,owner,roadmap_owner,sort_order) VALUES (?,?,?,?,?,?,?,?)`);
  const insT = db.prepare(`INSERT INTO tasks (product_id,type,name,description,confidence,money,audience,reputation,impact,effort,frequency,applications,tech_confidence,tech_impact,product_score,tech_effort,damage,risk_confidence,risk_effort,time_to_trigger,urgency_coeff) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const D = { confidence:50,money:0,audience:0,reputation:1,impact:1,effort:1,frequency:0,applications:0,tech_confidence:1,tech_impact:1,product_score:0,tech_effort:1,damage:1,risk_confidence:1,risk_effort:1,time_to_trigger:12,urgency_coeff:1 };

  PRODUCTS.forEach((p,idx) => {
    const r=insP.run(p.name,p.description,p.icon,p.color,p.criticality,p.owner,p.roadmap_owner,idx);
    const pid=r.lastInsertRowid;
    ['product','tech','risk'].forEach(type=>{
      (p.tasks[type]||[]).forEach(t=>{
        const m={...D,...t};
        insT.run(pid,type,m.name,m.description||'',m.confidence,m.money,m.audience,m.reputation,m.impact,m.effort,m.frequency,m.applications,m.tech_confidence,m.tech_impact,m.product_score,m.tech_effort,m.damage,m.risk_confidence,m.risk_effort,m.time_to_trigger,m.urgency_coeff);
      });
    });
  });

  console.log(`✅ Seeded ${PRODUCTS.length} products, ${DEMO_USERS.length} users`);
  console.log('👤 Demo accounts:');
  for (const u of DEMO_USERS) {
    console.log(`   ${u.role.padEnd(16)} ${u.email.padEnd(36)} / ${u.password}`);
  }
}

if (process.argv[1].endsWith('seed.js')) {
  const db = getDb(); await seed(db); closeDb();
}
