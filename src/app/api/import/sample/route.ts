import { NextRequest, NextResponse } from 'next/server';

const SAMPLES: Record<string, string> = {
  assets: 'asset_tag,name,serial,model,model_number,category,manufacturer,status,supplier,location,company,purchase_date,purchase_cost,order_number,warranty_months,notes\nAST-2001,Example Laptop,SN123456,ExampleBook Pro,EBP-14,Laptops,Apple,Ready to Deploy,TechWorld,Dhaka HQ,Potaka IT,2025-01-15,1299.00,ORD-1001,36,Demo row\n',
  users: 'name,username,email,password,role,job_title,phone,employee_num,department,location\nAlice Example,alice,alice@example.com,password,user,Technician,555-0100,E-101,IT,Dhaka HQ\n',
  accessories: 'name,category,manufacturer,supplier,location,company,qty,min_qty,model_number,purchase_date,purchase_cost,order_number,notes\nUSB-C Dock,Accessories,Anker,TechWorld,Dhaka HQ,Potaka IT,10,2,UCD-100,2025-01-10,89.00,ORD-2001,Demo row\n',
  components: 'name,serial,category,manufacturer,supplier,location,company,qty,min_qty,purchase_date,purchase_cost,order_number,notes\nNVMe SSD 1TB,SSD-0001,Storage,Samsung,TechWorld,Dhaka HQ,Potaka IT,5,1,2025-01-10,119.00,ORD-2002,Demo row\n',
  consumables: 'name,category,manufacturer,supplier,location,company,qty,min_qty,item_no,model_number,purchase_date,purchase_cost,order_number,notes\nPrinter Toner,Printing,HP,TechWorld,Dhaka HQ,Potaka IT,20,5,TNR-88,CF283A,2025-01-10,59.00,ORD-2003,Demo row\n',
  licenses: 'name,product_key,category,manufacturer,supplier,company,seats,purchase_date,purchase_cost,expiration_date,termination_date,notes\nExample Office Suite,XXXX-XXXX-XXXX,Software,Microsoft,TechWorld,Potaka IT,10,2025-01-01,499.00,2026-01-01,,Demo row\n',
};

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get('type') ?? 'assets';
  const csv = SAMPLES[type] ?? SAMPLES.assets;
  return new NextResponse(csv, {
    headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="sample-${type}.csv"` },
  });
}
