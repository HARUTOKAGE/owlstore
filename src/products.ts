export type Category = 'Accessories' | 'Electronics' | 'Home' | 'Essentials'
export type Product = { id:string; name:string; category:Category; price:number; oldPrice?:number; image:string; color:string; badge?:string; description:string }
export const products:Product[] = [
{id:'arc-headphones',name:'Arc Wireless Headphones',category:'Electronics',price:189,oldPrice:229,image:'photo-1505740420928-5e560c06d30e',color:'#8f5044',badge:'BEST SELLER',description:'Immersive sound, considered comfort. Rich detail and all-day listening.'},
{id:'orbit-watch',name:'Orbit Everyday Watch',category:'Accessories',price:245,image:'photo-1523275335684-37898b6baf30',color:'#6d736a',badge:'NEW',description:'A quiet expression of precision, in brushed steel with a clean dial.'},
{id:'form-lamp',name:'Form Table Lamp',category:'Home',price:138,oldPrice:165,image:'photo-1507473885765-e6ed057f782c',color:'#9c7043',badge:'-16%',description:'Soft, warm light shaped by a sculptural silhouette.'},
{id:'field-tote',name:'Field Canvas Tote',category:'Accessories',price:58,image:'photo-1544816155-12df9643f363',color:'#857352',description:'Heavyweight recycled canvas with room for all the essentials.'},
{id:'studio-speaker',name:'Studio Bluetooth Speaker',category:'Electronics',price:129,image:'photo-1608043152269-423dbba4e7e1',color:'#624239',badge:'POPULAR',description:'Room-filling sound in a compact, tactile form.'},
{id:'ceramic-set',name:'Dune Ceramic Set',category:'Home',price:74,image:'photo-1490312278390-ab64016e0aa9',color:'#a2704d',description:'Hand-finished stoneware for slow mornings and long tables.'},
{id:'daily-bottle',name:'Daily Insulated Bottle',category:'Essentials',price:42,image:'photo-1602143407151-7111542de6e8',color:'#698078',description:'Dependable double-wall insulation designed for the long way round.'},
{id:'minimal-wallet',name:'Minimal Leather Wallet',category:'Accessories',price:89,image:'photo-1627123424574-724758594e93',color:'#604735',description:'A slim profile, honest materials and space for what you need.'},
{id:'desk-organizer',name:'Oak Desk Organizer',category:'Home',price:96,image:'photo-1497366754035-f200968a6e72',color:'#a1784e',description:'Solid oak with a natural oil finish, made to age beautifully.'},
{id:'pocket-charger',name:'Pocket Power Bank',category:'Electronics',price:64,image:'photo-1609091839311-d5365f9ff1c5',color:'#5c5365',description:'A compact power companion with USB-C fast charging.'},
{id:'travel-pouch',name:'Travel Utility Pouch',category:'Essentials',price:36,image:'photo-1553062407-98eeb64c6a62',color:'#69735b',description:'Water-resistant recycled fabric and an easy-access opening.'},
{id:'reading-light',name:'Clip Reading Light',category:'Essentials',price:31,image:'photo-1509042239860-f550ce710b93',color:'#6f5051',badge:'NEW',description:'Rechargeable, dimmable and gentle on tired eyes.'},
]
export const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n)
