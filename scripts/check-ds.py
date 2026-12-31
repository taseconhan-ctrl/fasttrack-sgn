import sys,openpyxl
from urllib.parse import quote
book=openpyxl.load_workbook(sys.argv[1])
assert book.sheetnames==['Đón','Tiễn']
colors=['4A86E8','FF6D01','BF9000','FF0000','FFFFFF','6AA84F','FFFFFF','6AA84F','FFFFFF']
for sheet,ids,total in zip(book,[[1,3,2,7,8,9],[5,4,6]],[8,3]):
 assert sheet.freeze_panes=='A2'
 assert [x.value for x in sheet[1]]==['Agency','Ống/Bãi','ETA','Flight','Họ tên khách','Loại dịch vụ','Giờ','Order','NV phụ trách','Liên hệ']
 assert all(c.font.bold and c.fill.fgColor.rgb=='FFFFFFFF' for c in sheet[1])
 for j,num in enumerate(ids,2):
  row=sheet[j]
  assert row[7].value==str(num).zfill(6) and row[7].number_format=='@',row[7].value
  assert row[4].value=='Demo '+str(num-1)+(' +2' if num==1 else '')
  assert row[6].number_format=='hh:mm' and row[6].data_type=='d'
  if num==1:assert row[2].value.hour==8 and row[8].value=='Hùng'
  else:assert not row[2].value and not row[8].value
  if num==4:assert row[4].comment.text=='DEMO NOTE'
  if num==8:assert 'Trùng mã' in row[3].comment.text
  if num in [2,3,8]:assert not row[7].hyperlink
  else:assert row[7].hyperlink.target=='https://fasttrack.tasecomedia.vn/staff/booking/'+('incoming/' if num%2 else '')+str(99+num)
  if num==4:
   assert row[9].value=='Zalo' and row[9].hyperlink.target=='https://zalo.me/12025550101'
  elif num in [1,6]:
   assert row[9].value=='Gọi'
   assert row[9].hyperlink.target=='https://wa.me/12025550100?text='+quote("Hello, I'm a Fast Track staff member at Tan Son Nhat International Airport.",safe='')
  else:assert not row[9].value and not row[9].hyperlink
  for k,c in enumerate(row):
   assert c.fill.fgColor.rgb=='FF'+('E9D5FF' if num==1 and k==1 else colors[num-1])
   assert c.data_type!='f'
 assert all(not c.value for r in [len(ids)+2,len(ids)+3] for c in sheet[r])
 assert sheet.cell(len(ids)+4,6).value==total
print('PASS',sys.argv[1], '9 orders, 11 pax')
