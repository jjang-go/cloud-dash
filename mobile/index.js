import React,{useEffect,useRef,useState} from 'react';
import {AppState,BackHandler,Platform,StatusBar,View,Text,Pressable,StyleSheet} from 'react-native';
import {registerRootComponent} from 'expo';
import {WebView} from 'react-native-webview';
import game from './game.generated.js';
const h=React.createElement;
const endpoint=process.env.EXPO_PUBLIC_GAME_SERVER||'';
const source={...(endpoint?{baseUrl:endpoint}:{}),html:game.replace('<head>',()=>'<head><script>window.CLOUD_SERVER='+JSON.stringify(endpoint).replaceAll('<','\\u003c')+';<\/script>')};
function CloudDash(){
 const view=useRef(null),[failed,fail]=useState(false);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',s=>{if(s!=='active')view.current?.injectJavaScript('window.dispatchEvent(new Event("blur"));true;')});
  const back=Platform.OS==='android'?BackHandler.addEventListener('hardwareBackPress',()=>{
   view.current?.injectJavaScript('window.dispatchEvent(new KeyboardEvent("keydown",{code:"Escape"}));true;');
   return true
  }):null;
  return ()=>{sub.remove();back?.remove()}
 },[]);
 return h(View,{style:styles.page},
  h(StatusBar,{hidden:true}),
  failed?h(Pressable,{accessibilityRole:'button',style:styles.retry,onPress:()=>fail(false)},h(Text,null,'게임 다시 열기')):
  h(WebView,{ref:view,source,style:styles.page,javaScriptEnabled:true,domStorageEnabled:false,cacheEnabled:false,
    originWhitelist:['*'],scrollEnabled:false,bounces:false,allowsInlineMediaPlayback:true,
    onShouldStartLoadWithRequest:q=>q.url==='about:blank'||q.url.startsWith('data:text/html')||!!endpoint&&(q.url===endpoint||q.url===endpoint+'/'),
    onError:()=>fail(true),onRenderProcessGone:()=>fail(true),onContentProcessDidTerminate:()=>fail(true),
    setSupportMultipleWindows:false,androidLayerType:'hardware',mediaPlaybackRequiresUserAction:true}))
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#56befa'},retry:{margin:44,backgroundColor:'white',padding:18,borderRadius:24}});
registerRootComponent(CloudDash);
