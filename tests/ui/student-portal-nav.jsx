// Harness isolado do Portal do Aluno para o teste de responsividade do menu.
// Usa apenas dados fictícios (seedDemoData) em localStorage; rede externa é bloqueada pelo runner.
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/index.css';
import { db, seedDemoData } from '../../src/lib/storage.ts';
import { StudentPortal } from '../../src/components/student/StudentPortal.tsx';

const params = new URLSearchParams(location.search);
const simplified = params.get('simplified') === '1';

localStorage.clear();
seedDemoData();
const org = db.getOrganizations()[0];
const user = db.getUserById('usr_aluno_pedro');
db.setCurrentUser(user);

class Boundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error: String(error) }; }
  componentDidCatch(error) { window.__NAV_QA_ERROR__ = String(error); }
  render() { return this.state.error ? <pre data-qa-error>{this.state.error}</pre> : this.props.children; }
}

createRoot(document.getElementById('root')).render(
  <Boundary>
    <div className="min-h-screen bg-slate-100 p-3 sm:p-6">
      <StudentPortal
        currentUser={user}
        currentOrg={org}
        isSimplified={simplified}
        onSwitchToFullMode={() => { window.__NAV_QA_SWITCHED__ = true; }}
      />
    </div>
  </Boundary>
);
