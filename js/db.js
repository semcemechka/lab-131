/* Локальная база IndexedDB. Если браузер не поддерживает IndexedDB, используется localStorage. */
const ShoppingDB = (() => {
  const DB_NAME = 'shopping-list-pwa';
  const STORE = 'items';
  let db = null;
  const fallbackKey = 'shopping-list-items-v1';
  const seed = [
    {id:'seed-1',name:'Молоко',qty:'2',unit:'л',category:'Молочные',emoji:'🥛',done:false,favorite:false,created:1},
    {id:'seed-2',name:'Хлеб',qty:'1',unit:'шт.',category:'Бакалея',emoji:'🥖',done:true,favorite:false,created:2},
    {id:'seed-3',name:'Яйца',qty:'10',unit:'шт.',category:'Молочные',emoji:'🥚',done:false,favorite:false,created:3},
    {id:'seed-4',name:'Сыр',qty:'200',unit:'г',category:'Молочные',emoji:'🧀',done:false,favorite:false,created:4},
    {id:'seed-5',name:'Помидоры',qty:'500',unit:'г',category:'Овощи',emoji:'🍅',done:false,favorite:false,created:5},
    {id:'seed-6',name:'Огурцы',qty:'3',unit:'шт.',category:'Овощи',emoji:'🥒',done:false,favorite:false,created:6},
    {id:'seed-7',name:'Бананы',qty:'1',unit:'кг',category:'Фрукты',emoji:'🍌',done:false,favorite:false,created:7}
  ];
  function readFallback(){try{return JSON.parse(localStorage.getItem(fallbackKey))||null}catch(e){return null}}
  function writeFallback(items){localStorage.setItem(fallbackKey,JSON.stringify(items))}
  function open(){
    return new Promise((resolve,reject)=>{
      if(!('indexedDB' in window)){resolve(null);return}
      const request=indexedDB.open(DB_NAME,1);
      request.onupgradeneeded=()=>{const d=request.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'})};
      request.onsuccess=()=>{db=request.result;resolve(db)};
      request.onerror=()=>reject(request.error);
    });
  }
  async function init(){
    try{await open();const current=await getAll();if(!current.length){for(const item of seed)await put(item)}}catch(e){if(!readFallback())writeFallback(seed)}
  }
  function transaction(mode,action){
    return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);const store=tx.objectStore(STORE);const req=action(store);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  }
  async function getAll(){if(!db)return readFallback()||[];return transaction('readonly',s=>s.getAll())}
  async function put(item){if(!db){const a=readFallback()||[];const i=a.findIndex(x=>x.id===item.id);if(i<0)a.push(item);else a[i]=item;writeFallback(a);return item}return transaction('readwrite',s=>s.put(item))}
  async function remove(id){if(!db){writeFallback((readFallback()||[]).filter(x=>x.id!==id));return}return transaction('readwrite',s=>s.delete(id))}
  async function clearDone(){const items=await getAll();for(const item of items.filter(x=>x.done))await remove(item.id)}
  return {init,getAll,put,remove,clearDone};
})();