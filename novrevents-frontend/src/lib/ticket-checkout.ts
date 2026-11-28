import {api,ensureCsrfToken,unwrap} from './api/client'

export async function openTicketCheckout(manageUrl:string){
  const path=new URL(manageUrl,window.location.origin).pathname
  const token=path.split('/').pop()!
  await ensureCsrfToken()
  const checkout=await unwrap(api.POST('/api/v1/public/registrations/{token}/checkout',{params:{path:{token}}}))
  sessionStorage.setItem('ticket:'+checkout.reference,path)
  window.location.assign(checkout.url)
}
