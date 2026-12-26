import React from 'react';
import {createRoot} from 'react-dom/client';
import game from './game.generated.js';
const endpoint=import.meta.env.VITE_GAME_SERVER||location.origin;
const srcDoc=game.replace('<head>',()=>'<head><script>window.CLOUD_SERVER='+JSON.stringify(endpoint).replaceAll('<','\\u003c')+';<\/script>');
function CloudDash(){
 return React.createElement('iframe',{srcDoc,title:'Cloud Dash 비행 레이스',allow:'fullscreen; autoplay',onLoad:event=>event.currentTarget.focus()})
}
createRoot(document.getElementById('root')).render(React.createElement(CloudDash));
