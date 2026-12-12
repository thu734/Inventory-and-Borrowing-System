import { useState } from 'react';
import { EquipmentCatalog } from '../features/catalog/EquipmentCatalog';
import { CustodianWorkspace } from '../features/custodian/CustodianWorkspace';
import { useAuth } from '../features/auth/AuthProvider';
// Retains the original mounted callback/stale-response test seam. Production uses App's task routes.
export function IntegratedFeatures() {
  const [version, setVersion] = useState(0);
  const { session } = useAuth();
  const changed = () => setVersion(value => value + 1);
  return <><EquipmentCatalog canBorrow={session?.user.role === 'BORROWER'} refreshVersion={version} />{session?.user.role === 'CUSTODIAN' && <CustodianWorkspace onCheckout={changed} onReturned={changed} onInventoryChanged={changed} />}</>;
}
