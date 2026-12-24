import { NextRequest, NextResponse } from 'next/server'
export function proxy(req:NextRequest){
 const headers=new Headers(req.headers)
 headers.set('x-language',req.nextUrl.pathname.match(/^\/(kn|ta)(?:\/|$)/)?.[1]||'en')
 const res=NextResponse.next({request:{headers}})
 res.headers.set('X-Content-Type-Options','nosniff')
 res.headers.set('X-Frame-Options','DENY')
 res.headers.set('Referrer-Policy','no-referrer')
 return res
}
