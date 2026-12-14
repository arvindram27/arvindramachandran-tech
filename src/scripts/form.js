/* contact form controller, the states the markup promises */
(function(){
  function initForm(){
  var form=document.querySelector('[data-contact-form]');
  if(!form || form.dataset.controllerReady==='true') return;
  form.dataset.controllerReady='true';
  var submit=form.querySelector('[data-contact-submit]');
  var statusEl=form.querySelector('[data-contact-status]');
  var successEl=document.querySelector('[data-contact-success]');
  var countEl=form.querySelector('[data-contact-count]');
  var endpoint=form.getAttribute('data-endpoint')||'/api/contact';
  var label=submit.textContent;
  var busy=false;

  function setFieldError(n,text){
    var input=form.elements[n], node=form.querySelector('[data-field-error="'+n+'"]');
    if(!input||!node) return;
    if(text){node.textContent=text;node.hidden=false;input.setAttribute('aria-invalid','true');}
    else{node.textContent='';node.hidden=true;input.removeAttribute('aria-invalid');}
  }
  function check(n){
    var v=form.elements[n].value.replace(/^\s+|\s+$/g,'');
    if(n==='name'){ if(!v||v.length<2) return 'Add your name.'; return ''; }
    if(n==='email'){
      if(!v) return 'Add your email.';
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'That email looks incomplete.';
      return '';
    }
    if(n==='message'){
      if(!v) return 'Add a message.';
      if(v.length<10) return 'A little more detail helps.';
      return '';
    }
    return '';
  }
  function validate(n){ var e=check(n); setFieldError(n,e); return !e; }
  function setStatus(text,tone){
    if(!text){statusEl.hidden=true;statusEl.textContent='';return;}
    statusEl.textContent=text;statusEl.setAttribute('data-tone',tone||'ok');statusEl.hidden=false;
  }
  function setBusy(on){
    busy=on;submit.disabled=on;
    if(on){submit.setAttribute('aria-busy','true');submit.textContent='Sending...';}
    else{submit.removeAttribute('aria-busy');submit.textContent=label;}
    form.setAttribute('aria-busy',on?'true':'false');
  }
  var order=['name','email','message'];
  order.forEach(function(n){
    var el=form.elements[n];
    el.addEventListener('blur',function(){ validate(n); });
    el.addEventListener('input',function(){
      if(el.getAttribute('aria-invalid')==='true') validate(n);
      if(n==='message'&&countEl) countEl.textContent=el.value.length+' / 2000';
    });
  });
  form.addEventListener('submit',function(ev){
    ev.preventDefault();
    if(busy) return;
    var bad=[];
    order.forEach(function(n){ if(!validate(n)) bad.push(n); });
    if(bad.length){ setStatus('Check the fields marked below.','error'); form.elements[bad[0]].focus(); return; }
    setStatus('');
    setBusy(true);
    var payload={
      name:form.elements.name.value,
      email:form.elements.email.value,
      message:form.elements.message.value,
      company:form.elements.company?form.elements.company.value:''
    };
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)})
      .then(function(res){
        return res.json().catch(function(){return {};}).then(function(data){return {res:res,data:data};});
      })
      .then(function(r){
        if(r.res.ok&&r.data&&r.data.ok){
          form.hidden=true;
          if(successEl){successEl.hidden=false;successEl.setAttribute('tabindex','-1');successEl.focus();}
          return;
        }
        if(r.res.status===502||(r.data&&r.data.error==='notify_failed')){
          setStatus(form.getAttribute('data-notify-failed-message'),'error');
        }else{
          setStatus(form.getAttribute('data-error-message'),'error');
        }
        setBusy(false);
      })
      .catch(function(){
        setStatus(form.getAttribute('data-error-message'),'error');
        setBusy(false);
      });
  });
  }
  document.addEventListener('astro:page-load', initForm);
})();
