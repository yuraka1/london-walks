// ---- Children with their own phone: the part of the grown-ups, on the page of the family ----
// A link instead of an account. It is shown once, as a code to scan; the server keeps only its print. docs/CHILD_LINKS.md
// cloud.js gives the connection and who the family is: lwShowChildren({db,familyId,may}).
const CHILD_AGES=[['under8','Under 8'],['8to12','8 to 12'],['13to17','13 to 17']];
let childrenOf=null,childCode=null;
function childLink(token){return new URL('child.html#'+token,location.href.split(/[?#]/)[0]).href}
window.lwShowChildren=async family=>{
 if(family)childrenOf=family;const box=document.getElementById('familyChildren');if(!box)return;
 const on=featureOn('child_links'),now=childrenOf;if(!now?.familyId||!now.may||!readStore('lw-flags')?.child_links){box.replaceChildren();childCode=null;return}
 const {data,error}=await now.db.from('child_links').select('id,name,age_group,created_at').eq('family_id',now.familyId).order('created_at');
 if(now!==childrenOf)return;const list=data||[];
 if(error){if(on&&!box.firstChild)box.append(childMake('div','note','The children could not be loaded. Check your connection.'));return}
 if(!on&&!list.length){box.replaceChildren();return}
 const said=childMake('div','note');said.id='childSaid';said.setAttribute('role','status');
 box.replaceChildren(childMake('h3','','Children with their own phone'),childMake('div','note','No account or email needed. They see your coming walks and send you ideas. Only grown-ups change a walk.'),...list.map(c=>childLine(c,on)));
 if(childCode)box.append(childCodeCard());else if(on&&list.length<10)box.append(childForm(!list.length));box.append(said);
};
function childMake(tag,cls='',text=''){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
function childSay(text){const e=document.getElementById('childSaid');if(e)e.textContent=text}
async function childAsk(name,args){const {data,error}=await childrenOf.db.rpc(name,args);if(error)throw Error(/fetch|network|load failed/i.test(error.message)?'No connection. Try again.':error.message);return data}
function childLine(c,on){
 const line=childMake('div','person-line child-line'),age=childMake('select'),link=(text,label,run)=>{const b=childMake('button','link',text);b.type='button';b.setAttribute('aria-label',label);b.onclick=async()=>{b.disabled=true;childSay('');try{await run()}catch(e){childSay(e.message)}b.disabled=false};return b};
 age.setAttribute('aria-label','Age of '+c.name);CHILD_AGES.forEach(([v,t])=>age.append(new Option(t,v,false,v===c.age_group)));
 age.onchange=async()=>{try{await childAsk('set_child_age',{p_child:c.id,p_age:age.value});childSay('Saved. Stories for '+c.name+' now follow this age.')}catch(e){age.value=c.age_group;childSay(e.message)}};
 line.append(childMake('span','',c.name),age);
 if(on)line.append(link('New code','New code for '+c.name,async()=>{if(!confirm('Make a new code for '+c.name+'? The old link stops working at once.'))return;childCode={name:c.name,token:await childAsk('new_child_link',{p_child:c.id})};await lwShowChildren();document.getElementById('childCode')?.scrollIntoView({block:'nearest'})}));
 line.append(link('Remove','Remove '+c.name,async()=>{if(!confirm('Remove '+c.name+'? The link stops working, and their ideas are deleted.'))return;await childAsk('remove_child',{p_child:c.id});childCode=null;await lwShowChildren();childSay(c.name+' is removed.');void window.lwLoadSuggestions?.()}));
 return line;
}
function childForm(first){
 const all=childMake('details','child-form'),head=childMake('summary','button secondary',first?'＋ Add a child':'＋ Add another child'),form=childMake('form'),nameLabel=childMake('label','','Name or nickname'),name=childMake('input'),ages=childMake('fieldset'),go=childMake('button','','Show the code');
 nameLabel.htmlFor=name.id='childName';name.maxLength=40;name.autocomplete='off';name.required=true;ages.append(childMake('legend','','Age, so that stories fit'));
 CHILD_AGES.forEach(([v,t])=>{const l=childMake('label','child-age'),r=childMake('input');r.type='radio';r.name='childAge';r.value=v;r.required=true;l.append(r,childMake('span','',t));ages.append(l)});
 form.append(nameLabel,name,ages,go);
 form.onsubmit=async e=>{e.preventDefault();const n=name.value.trim();if(!n)return name.focus();go.disabled=true;childSay('');
  try{const made=await childAsk('add_child',{p_family:childrenOf.familyId,p_name:n,p_age:form.elements.childAge.value});childCode={name:n,token:made.token};await lwShowChildren();document.getElementById('childCode')?.scrollIntoView({block:'nearest'})}catch(x){childSay(x.message)}go.disabled=false};
 all.append(head,form);return all;
}
// The link is on this page only until Done: afterwards nobody can show it again, only make a new one.
function childCodeCard(){
 const {name,token}=childCode,url=childLink(token),card=childMake('div','child-code');card.id='childCode';const copy=childMake('button','secondary','Copy the link instead'),done=childMake('button','','Done');copy.type=done.type='button';
 card.append(childMake('strong','','Scan this with '+name+'’s phone'),qrPicture(url,'Code with the link for '+name),childMake('div','note','Open the camera and point it at the code. To find the page again easily, add it to the Home Screen. Whoever has this link sees your walks, so give it only to '+name+'.'),copy,done);
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);childSay('Copied. Send it to '+name+' only.')}catch(e){const field=childMake('input');field.readOnly=true;field.value=url;field.setAttribute('aria-label','Link for '+name);copy.replaceWith(field);field.select();childSay('Copy the link from the field.')}};
 done.onclick=()=>{childCode=null;void lwShowChildren()};return card;
}
