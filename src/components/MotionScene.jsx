import {useEffect} from 'react';
import {motion,useReducedMotion,useScroll,useTransform} from 'framer-motion';
import {useLocation} from 'react-router-dom';

export function MotionScene(){
 const reduced=useReducedMotion();
 const {pathname}=useLocation();
 const {scrollY,scrollYProgress}=useScroll();
 const y=useTransform(scrollY,[0,1600],[0,-140]);
 useEffect(()=>{
  if(reduced)return;
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   if(entry.isIntersecting){entry.target.classList.add('reveal-visible');observer.unobserve(entry.target);}
  }),{threshold:0.06});
  const frame=requestAnimationFrame(()=>document.querySelectorAll('.panel,.stat-card,.ai-promo,.subject-card').forEach(el=>{
   el.classList.add('scroll-reveal');observer.observe(el);
  }));
  return()=>{cancelAnimationFrame(frame);observer.disconnect();document.querySelectorAll('.scroll-reveal').forEach(el=>el.classList.remove('scroll-reveal'));};
 },[pathname,reduced]);
 return <>
  <div className="ambient-scene" aria-hidden="true"><motion.div className="ambient-wash" style={reduced?{}:{y}}/><div className="ambient-grain"/></div>
  {!reduced&&<motion.div className="reading-progress" aria-hidden="true" style={{scaleX:scrollYProgress}}/>}
 </>;
}

export function LearningOrbit({semester}){
 const reduced=useReducedMotion();
 return <motion.div className="learning-orbit" aria-hidden="true" animate={reduced?{}:{y:[0,-10,0]}} transition={{duration:7,repeat:Infinity,ease:'easeInOut'}}>
  <div className="orbit-ring ring-one"/><div className="orbit-ring ring-two"/><div className="orbit-ring ring-three"/>
  <div className="orbit-core"><span>YOUR NEXT</span><strong>aha<span>!</span></strong><small>is closer than you think</small></div>
  <div className="orbit-note note-one"><span>✦</span><div>Curiosity, connected<small>Ask. Understand. Grow.</small></div></div>
  <div className="orbit-note note-two"><span>↗</span><div>Semester {semester}<small>Your journey, your pace</small></div></div>
  <i className="orbit-dot dot-one"/><i className="orbit-dot dot-two"/><i className="orbit-star">✧</i>
 </motion.div>;
}
