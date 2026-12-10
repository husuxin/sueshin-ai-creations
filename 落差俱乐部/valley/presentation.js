// Wall-clock accents. The movement solvers still receive their original fixed step.
(() => {
  'use strict';
  function create(){
    const inactive=Infinity;
    let swap,fall,finish,tap,power,side,tapPower,result;
    function reset(){
      swap=fall=finish=tap=inactive;
      power=tapPower=0;side=1;result=null;
    }
    function impact(s,incomingSpeed){
      fall=0;
      power=Math.min(1,.032*incomingSpeed+.019*s.lastNormalImpact);
      const lateral=s.velocity.x*Math.cos(s.heading)+s.velocity.z*Math.sin(s.heading);
      side=Math.sign(s.lean||lateral||s.heading||1);
      return power;
    }
    function dismiss(){
      finish=inactive;result=null;
    }
    function advance(dt){
      const frozen=Math.min(dt,Math.max(0,.05-fall));
      const moving=dt-frozen,mid=finish+dt*.5;
      const finishRate=mid<1.2?1-.55*Math.sin(Math.PI*mid/1.2)**2:1;
      const swapTime=Math.max(0,Math.min(moving,.25-swap-frozen));
      swap+=dt;fall+=dt;finish+=dt;tap+=dt;
      if(finish>=3&&result)dismiss();
      return swapTime*Math.min(.33,finishRate)+(moving-swapTime)*finishRate;
    }
    function sample(display){
      display.wipeout=fall<.80?Math.max(0,(fall-.05)/.75):-1;
      display.wipeSide=side;display.wipePower=power;
      display.railTap=tap<.22?tapPower*(1-tap/.22)**2:0;
      display.finishShot=finish<1.2?finish/1.2:-1;
      display.finishResult=result;
      return swap<.22?Math.sin(Math.PI*swap/.22)**2:0;
    }
    reset();
    return {advance,sample,reset,impact,dismiss,
      switchGear(){swap=0},railStrike(strength){tap=0;tapPower=strength},
      complete(crossing){finish=0;result=crossing}};
  }
  globalThis.ValleyPresentation={create};
})();
