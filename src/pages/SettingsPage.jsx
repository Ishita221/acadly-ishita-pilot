import { api } from "../data.js";
import {useState} from 'react';
import { LogOut, Pencil, RefreshCw } from "lucide-react";
import { useApp } from "../context.js";
import { PageHeading } from "../components/ui.jsx";

export function SettingsPage() {
  const { user, demo, setModal, logout, switchMode, notify,service } = useApp();
  const [alerts,setAlerts]=useState(()=>localStorage.getItem('acadly-browser-alerts')==='on');
  const [recoveryPassword,setRecoveryPassword]=useState(''),[recoveryCode,setRecoveryCode]=useState(''),[recoveryBusy,setRecoveryBusy]=useState(false);
  return (
    <>
      <PageHeading
        eyebrow="MAKE YOURSELF AT HOME"
        title="A workspace that fits you."
        description="Keep your details up to date for a more relevant academic experience."
      />
      {!demo && service?.emailConfigured && !user.emailVerified && (
        <div className="info-banner">
          <div>
            <strong>Verify your email</strong>
            <p>
              Confirm your email address to help protect your account.
            </p>
            <button
              className="text-link"
              onClick={async () => {
                try {
                  const r = await api.post("/auth/resend-verification");
                  notify(r.data.message);
                } catch (e) {
                  notify(
                    e.response?.data?.message ||
                      "Could not send verification email.",
                  );
                }
              }}
            >
              Resend verification link
            </button>
          </div>
        </div>
      )}
      <section className="panel settings-panel">
        <div className="section-heading">
          <div>
            <h2>Academic profile</h2>
            <p>Used to personalize your university notifications.</p>
          </div>
          <button className="secondary" onClick={() => setModal("profile")}>
            <Pencil size={15} />
            Edit profile
          </button>
        </div>
        <div className="profile-details">
          {[
            ["Full name", user.fullName],
            ["Email address", user.email],
            ["University", user.university],
            ["Course", user.course],
            ["Branch", user.branch],
            ["Academic year", user.academicYear],
            ["Semester", user.semester],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="panel settings-panel">
        <div className="section-heading"><div><h2>Your data, with you</h2><p>Download your profile, subjects, study sessions, plans and chat history. Keep this personal file private.</p></div></div>
        {!demo?<a className="secondary" href={(import.meta.env.VITE_API_URL||'/api')+'/account/export'}>Download my data</a>:<p>Sign in to download your saved account data.</p>}
      </section>
      {!demo&&<section className="panel settings-panel">
        <div className="section-heading"><div><h2>A way back to your account</h2><p>Save a private recovery code to reset your password without email. Each code can be used once. Generating a new code replaces the previous one.</p></div></div>
        <form onSubmit={async(e)=>{e.preventDefault();setRecoveryBusy(true);setRecoveryCode('');try{const r=await api.post('/auth/recovery-code',{password:recoveryPassword});setRecoveryCode(r.data.code);setRecoveryPassword('');}catch(e){notify(e.response?.data?.message||'Could not generate a recovery code.');}finally{setRecoveryBusy(false);}}}>
          <label className="field"><span>Confirm your current password</span><input type="password" autoComplete="current-password" required maxLength={72} value={recoveryPassword} onChange={e=>setRecoveryPassword(e.target.value)}/></label>
          <button className="secondary" disabled={recoveryBusy}>{recoveryBusy?'Generating…':'Generate recovery code'}</button>
        </form>
        {recoveryCode&&<div className="info-banner"><div><strong>Save this code now. It is only shown here once.</strong><p style={{overflowWrap:'anywhere',fontFamily:'monospace',userSelect:'all'}}>{recoveryCode}</p><button className="text-link" onClick={()=>{const blob=new Blob(['Acadly account recovery code\n\n'+recoveryCode+'\n\nKeep this code private. It can reset your password once.'],{type:'text/plain'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='acadly-recovery-code.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Download recovery code</button></div></div>}
      </section>}
      <section className="panel settings-panel">
        <div className="section-heading"><div><h2>Stay in the loop</h2><p>Optional desktop alerts for workspace updates while Acadly is open in the background.</p></div></div>
        <button className="secondary" onClick={async()=>{
          if(alerts){localStorage.removeItem('acadly-browser-alerts');setAlerts(false);return;}
          if(!('Notification' in window)){notify('This browser does not support desktop alerts.');return;}
          const permission=await Notification.requestPermission();
          if(permission==='granted'){localStorage.setItem('acadly-browser-alerts','on');setAlerts(true);notify('Desktop alerts enabled.');}
          else notify('Alerts are off. You can change permission in your browser settings.');
        }}>{alerts?'Turn off desktop alerts':'Enable desktop alerts'}</button>
      </section>
      <section className="panel settings-panel">
        <div className="section-heading">
          <div>
            <h2>{demo ? "Sample workspace" : "Account"}</h2>
            <p>
              {demo
                ? "Your sample data is saved only in this browser. Create an account to save records on the server."
                : "Your study records belong to your account."}
            </p>
          </div>
          <button className="secondary" onClick={logout}>
            <LogOut size={15} />
            {demo ? "Sign in / create account" : "Sign out"}
          </button>
        </div>
        {demo && (
          <button
            className="text-link"
            onClick={() =>
              setModal({
                type: "confirm",
                title: "Reset sample workspace?",
                text: "Your changes to sample subjects, sessions, and bookmarks will be removed.",
                action: () => {
                  localStorage.removeItem("acadly-demo-v1");
                  window.location.assign("/");
                },
              })
            }
          >
            <RefreshCw size={14} />
            Reset sample data
          </button>
        )}
      </section>
    </>
  );
}
