import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get('type') ?? 'assets';
  const csv = type === 'users'
    ? 'name,username,email,password,role,job_title,phone,employee_num,department,location\nAlice Example,alice,alice@example.com,password,user,Technician,555-0100,E-101,IT,Dhaka HQ\n'
    : 'asset_tag,name,serial,model,model_number,category,manufacturer,status,supplier,location,company,purchase_date,purchase_cost,order_number,warranty_months,notes\nAST-2001,Example Laptop,SN123456,ExampleBook Pro,EBP-14,Laptops,Apple,Ready to Deploy,TechWorld,Dhaka HQ,Potaka IT,2025-01-15,1299.00,ORD-1001,36,Demo row\n';
  return new NextResponse(csv, {
    headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="sample-${type}.csv"` },
  });
}
