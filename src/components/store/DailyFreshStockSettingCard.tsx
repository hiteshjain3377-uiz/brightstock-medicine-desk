import { useEffect, useId, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { readDailyFreshStock, dailyFreshCommand } from '@/lib/daily-fresh-stock';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent } from '@/components/ui/card';
import { ModuleCardHeader } from '@/components/store/ModuleCardHeader';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
export function DailyFreshStockSettingCard({storeId}:{storeId:string}) {
  const id=useId(),{toast}=useToast();const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState('');
  useEffect(()=>{let active=true;setBusy(true);setError('');readDailyFreshStock(storeId).then(s=>{if(active){setEnabled(s.enabled);if(s.setup_required)setError('Daily stock needs the connected-store SQL update before enabling.');}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[storeId]);
  async function save(next:boolean){setBusy(true);try{await dailyFreshCommand(storeId,'settings',{enabled:next},crypto.randomUUID());setEnabled(next);toast({title:next?'Daily Fresh Stock enabled':'Daily Fresh Stock disabled'});}catch(e){toast({title:'Setting was not saved',description:e instanceof Error?e.message:'Please retry.',variant:'destructive'});}finally{setBusy(false);}}
  return <Card className="md:col-span-2"><ModuleCardHeader icon={CalendarCheck} title="Daily Fresh Stock" description="Daily receiving, closing counts and batch stock reports." /><CardContent className="space-y-4 min-w-0"><div className="flex items-center justify-between gap-4 p-4 border rounded-lg"><Label htmlFor={id} className="text-sm font-semibold">Enable Daily Fresh Stock</Label><Switch id={id} checked={enabled} disabled={busy||!!error} onCheckedChange={save}/></div>{error?<p role="alert" className="text-sm text-destructive">{error}</p>:<p role="status" className="text-xs text-muted-foreground mt-1 break-words">{busy?'Loading / saving…':enabled?'Active · daily stock screens are available.':'Off · daily stock screens are hidden.'}</p>}<p className="text-xs text-muted-foreground mt-1 break-words">Switching off retains history, medicine batches and all existing expiry and billing checks.</p></CardContent></Card>;
}
