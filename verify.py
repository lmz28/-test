"""独立浏览器环境下的端到端回归。运行需 Python、Playwright 和 Edge。"""
import csv
import io
import json
import base64
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
folder = root / "演示截图"
folder.mkdir(exist_ok=True)
errors = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge", headless=True,
        args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"])
    p = browser.new_page(viewport={"width": 1440, "height": 960}, accept_downloads=True)
    p.set_default_timeout(3000)
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.goto((root/"index.html").as_uri())

    def click(key):
        p.locator('[data-go="'+key+'"]:visible').first.click()

    def value(expr):
        return p.evaluate(expr)

    # 登录（初始组长账号 admin / admin）
    p.fill("#loginUser","admin")
    p.fill("#loginPass","admin")
    click("login")
    assert value("me && me.user==='admin' && me.role==='班组长'")

    def shot(name):
        p.evaluate("window.scrollTo(0,0)")
        p.wait_for_function("!document.querySelector('#toast').classList.contains('show')",timeout=5000)
        p.mouse.move(1,1)
        p.screenshot(path=folder/(name+".png"), full_page=True, animations="disabled")

    def count():
        return value("db.rows.length")

    def export_rows():
        click("export")
        with p.expect_download() as event:
            click("doCSV")
        data=event.value.path().read_bytes()
        assert data.startswith(b"\xef\xbb\xbf")
        return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"))))

    def reset():
        click("restart")
        click("accept")

    def save_form():
        p.check("#confirmed")
        click("forward")
        click("forward")
        click("submit")

    initial=count()
    assert initial>32 and p.locator(".ring strong").inner_text()=="32"
    shot("01-工作台")
    p.set_viewport_size({"width":390,"height":844})
    assert value("document.documentElement.scrollWidth<=390")
    p.screenshot(path=folder/"08-手机工作台.png")
    click("toggle")
    click("report")
    assert value("document.documentElement.scrollWidth<=390")
    p.set_viewport_size({"width":1440,"height":960})
    click("record")
    p.wait_for_function("document.querySelector('#elapsed')?.innerText==='00:01'",timeout=8000)
    value("window.testStream=capture.stream")
    click("stopAudio")
    p.wait_for_function("document.querySelector('audio')?.readyState>=1")
    assert value("testStream.getTracks().every(t=>t.readyState==='ended')")
    original=value("audioUrl")
    click("record")
    p.wait_for_selector("#elapsed")
    click("discardAudio")
    assert original==value("audioUrl")
    click("removeSound")
    value("""() => {
      window.getMic = navigator.mediaDevices.getUserMedia
      navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('blocked','NotAllowedError')}
    }""")
    click("record")
    p.wait_for_selector("#recordError:not(:empty)")
    assert "麦克风权限" in p.inner_text("#recordError")
    value("() => {navigator.mediaDevices.getUserMedia=window.getMic}")
    print("PASS simulated mic recording, stop, release, playback metadata, cancel, denied access")
    for i in range(10):
        click("gallery")
        p.wait_for_function("document.querySelectorAll('.gallery img').length===10 && [...document.querySelectorAll('.gallery img')].every(img=>img.naturalWidth>0)",timeout=8000)
        if i==0:
            p.locator("dialog").screenshot(path=root/"测试图预览.png")
        click("usePhoto:"+str(i))
        assert value("form.image.label===labels["+str(i//2)+"]")
        assert value("form.image.low")== (i>=8)
        assert value("form.image.filename") == sorted((root/"现场测试图片").glob("*.png"))[i].name
    click("removeImage")
    print("PASS 10 test images and 5 simulated labels")
    click("sample")
    pic=base64.b64decode(value("form.image.src.split(',')[1]"))
    p.set_input_files("#photo",{"name":"装配线卡料.png","mimeType":"image/png","buffer":pic})
    p.wait_for_function("form.image.filename==='装配线卡料.png'")
    assert value("form.image.confidence")==78
    p.fill("#text","装配二区输送线A卡料，后续工位暂时无法供料，请联系班组长。")
    p.locator("#score").press("End")
    assert "建议人工复核" in p.inner_text("#vision")
    p.select_option("#correction","通道占用")
    shot("02-图片与语音校对")
    click("forward")
    assert value("form.speech.edited")
    assert p.input_value("#asset")=="输送线A" and p.input_value("#priority")=="较紧急"
    assert p.input_value("#location")=="装配二区"
    shot("03-提取与分级")
    p.select_option("#priority","紧急")
    click("forward")
    assert "SOP-003" in p.input_value("#advice")
    assert "由现场负责人核验" in p.input_value("#notice")
    click("retrieve")
    p.fill("#notice",p.input_value("#notice")+" 请记录回执。")
    click("forward")
    assert value("form.step")==2
    p.check("#confirmed")
    shot("04-知识依据与草稿")
    click("forward")
    assert value("form.route.nodes.length")>1
    shot("05-建议路线")
    click("cell:B4")
    assert "B4" not in value("form.route.nodes")
    click("cell:A3")
    click("cell:A5")
    assert value("form.route.status")=="不可达"
    click("resetPath")
    assert value("form.route.status")=="可达"
    p.set_viewport_size({"width":390,"height":844})
    assert value("document.documentElement.scrollWidth<=390")
    p.set_viewport_size({"width":1440,"height":960})
    click("forward")
    click("submit")
    assert count()==initial+1
    rid=value("db.rows[0].id")
    p.reload()
    assert count()==initial+1
    click("history")
    p.fill("#q",rid)
    click("detail:"+rid)
    p.select_option("#updateState","已完成")
    p.fill("#updateResult","示例复核完成")
    p.check("#updateReview")
    click("update:"+rid)
    p.select_option("#category","物料/物流")
    p.select_option("#status","已完成")
    p.select_option("#priority","紧急")
    p.select_option("#review","已复核")
    p.fill("#from",value("day()"))
    assert p.locator("tbody tr").count()==1
    rows=export_rows()
    assert len(rows)==1 and rows[0]["处理结果"]=="示例复核完成"
    assert rows[0]["图片人工判定"]=="通道占用" and "回执" in rows[0]["班组通知"]
    assert json.loads(rows[0]["规则原始输出"])["priority"]=="较紧急"
    print("PASS picture, speech correction, priority edit, evidence, confirmation, obstacles, reload, filters, state change, CSV")
    click("stats")
    shot("06-统计分析")
    click("export")
    p.screenshot(path=folder/"07-导出范围.png")
    click("close")
    full=export_rows()
    assert len(full)==count()
    totals=[int(x) for x in p.locator(".stat strong").all_text_contents()]
    assert totals==[len(full),sum(r["低置信度复核"]=="是" for r in full),sum(r["人工修正"]=="是" for r in full),sum(r["处理状态"]=="已完成" for r in full)]
    for item in p.locator(".legendRow").all_inner_texts():
        category=next(c for c in value("categories") if c in item)
        assert int(item.split(category)[1].split()[0])==sum(r["异常类别"]==category for r in full)
    for bar in p.locator(".bar").all():
        label=bar.locator("span").inner_text()
        field="处理状态" if label in value("states") else "优先级" if label in value("priorities") else "识别模式"
        assert int(bar.locator("b").inner_text().split()[0])==sum(r[field]==label for r in full)
    print("PASS independent CSV vs metrics, category/status/priority/mode distributions",totals)
    p.set_viewport_size({"width":390,"height":844})
    assert value("document.documentElement.scrollWidth<=390")
    p.set_viewport_size({"width":1440,"height":960})
    click("history")
    click("delete:"+rid)
    click("close")
    assert count()==initial+1
    click("delete:"+rid)
    click("accept")
    p.reload()
    assert count()==initial
    print("PASS statistics, export scope, delete cancellation and persistence")
    click("report")
    p.fill("#text","看板显示异常")
    click("forward")
    assert p.input_value("#location")==""
    click("forward")
    assert value("form.step")==1
    p.fill("#location","试验场")
    p.select_option("#category","其他")
    click("forward")
    assert "知识库未找到相关依据" in p.input_value("#advice")
    p.check("#confirmed")
    click("forward")
    click("forward")
    assert not p.locator("dialog").is_visible()
    p.select_option("#end","B2")
    click("forward")
    click("submit")
    assert count()==initial+1
    print("PASS missing fields, unknown location, no knowledge match and text-only fallback")
    click("report")
    data=io.BytesIO()
    with wave.open(data,"wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(bytes(16000))
    p.set_input_files("#sound",{"name":"回放测试.wav","mimeType":"audio/wav","buffer":data.getvalue()})
    p.fill("#transcript","装配一区机械臂R01异响")
    click("copyTranscript")
    p.fill("#text","装配一区机械臂R02异响")
    click("forward")
    assert value("form.speech.edited") and p.input_value("#asset")=="机械臂R02"
    click("forward")
    save_form()
    assert count()==initial+2
    print("PASS WAV upload, manual transcript and correction")
    click("settings")
    with p.expect_download() as event:
        click("backup")
    backup=event.value.path().read_bytes()
    p.set_input_files("#restore",{"name":"bad.json","mimeType":"application/json","buffer":b"{}"})
    p.wait_for_function("document.querySelector('#toast').innerText.includes('导入失败')")
    click("clearDemo")
    click("accept")
    assert count()==2
    p.set_input_files("#restore",{"name":"test.json","mimeType":"application/json","buffer":backup})
    p.wait_for_function("db.rows.length>2")
    assert count()==initial+2
    assert value("analyze('装配二区没有发生火情，输送线卡料').symptom")== "卡料"
    assert value("analyze('二号车间输送机停止运行').category")=="设备运行"
    assert value("analyze('A区传送带被堵住了').priority")=="较紧急"
    click("history")
    p.fill("#q","NO-SUCH-ID")
    assert p.locator(".empty").is_visible()
    click("export")
    assert "没有可导出" in p.inner_text("#toast")
    click("settings")
    value("() => { Storage.prototype.setItem = () => { throw Error('quota') } }")
    alerts=[]
    def accept_dialog(d):
        alerts.append(d.message)
        d.accept()
    p.on("dialog",accept_dialog)
    click("prefs")
    assert alerts and "保存失败" in alerts[0]
    print("PASS empty export and simulated save failure")
    # 账号体系与角色权限回归
    click("settings")
    new_acc=value("nextAccount()")
    p.fill("#mName","小李")
    p.select_option("#mRole","处置员")
    click("addMember")
    assert value("db.accounts.at(-1).user")==new_acc
    assert value("db.accounts.at(-1).pass")=="123456"
    assert value("db.accounts.at(-1).role")=="处置员"
    click("logout")
    assert value("me===null && !!document.querySelector('#loginUser')")
    p.fill("#loginUser",new_acc)
    p.fill("#loginPass","123456")
    click("login")
    assert value("me.user")==new_acc and value("me.role")=="处置员"
    assert value("!document.querySelector('#mName')")
    assert value("can('update') && !can('submit')")
    assert value("viewLocked('report') && !viewLocked('work')")
    click("settings")
    p.fill("#oldPw","123456")
    p.fill("#newPw","newpass")
    click("changePw")
    assert value("me.pass")=="newpass"
    click("logout")
    p.fill("#loginUser",new_acc)
    p.fill("#loginPass","wrong")
    click("login")
    assert "不正确" in p.inner_text("#loginErr")
    p.fill("#loginPass","newpass")
    click("login")
    assert value("me.user")==new_acc
    click("logout")
    p.fill("#loginUser","admin")
    p.fill("#loginPass","admin")
    click("login")
    click("settings")
    click("resetPw:"+new_acc)
    click("accept")
    assert value("db.accounts.find(a=>a.user==='"+new_acc+"').pass")=="123456"
    click("delMember:"+new_acc)
    click("accept")
    assert value("db.accounts.length")==1
    print("PASS accounts, login, role permissions, password change/reset, member delete")
    assert not errors,errors
    print("PASS backup, invalid import, demo clearing, restore, NLP regressions")
    browser.close()
