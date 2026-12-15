const {Liquid, Drop}=require('liquidjs');
const l=new Liquid();
l.registerFilter('x',(v,...args)=>JSON.stringify(args));
(async()=>{
  for (const t of [
   "{% if form.posted_successfully? %}yes{% else %}no{% endif %}",
   "{{ a | x: 640, width: 3, h: 'q' }}",
   "{% liquid\n assign z = 'a,b' | split: ','\n for k in z\n echo k\n endfor\n%}",
   "{% if u != blank %}notblank{% else %}blank{% endif %}",
   "{% case t %}{% when 'list', 'boolean' %}L{% else %}E{% endcase %}",
   "{{ 3 | prepend: '0' | slice: -2, 2 }}",
   "{% if tpl contains 'customers' %}C{% endif %}",
  ]) {
    try { console.log(JSON.stringify(await l.parseAndRender(t,{form:{'posted_successfully?':true},a:1,u:undefined,t:'boolean',tpl:{indexOf(s){return 'customers/login'.indexOf(s)}}}))); } catch(e){ console.log('ERR', e.message) }
  }
})();
