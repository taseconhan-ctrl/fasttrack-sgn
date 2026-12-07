"""Exercise upload, approval, job execution and media download against Compose."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import time
import urllib.error
import urllib.request

BASE = "http://localhost:3000"


def media_tool(name, *args, data=None):
    return subprocess.check_output(
        ["docker", "compose", "exec", "-T", "worker", name, *args], input=data
    )


def read_project(path):
    with urllib.request.urlopen(BASE + path, timeout=10) as response:
        return json.load(response)


def wait_for_project(path, target):
    for _ in range(150):
        project = read_project(path)
        status = project["status"]
        if status == target:
            return project
        if status == "failed" or (target == "done" and status == "review" and project["error"]):
            raise RuntimeError(project["error"])
        time.sleep(2)
    raise TimeoutError(f"Project did not reach {target}")


def main():
    for _ in range(30):
        try:
            with urllib.request.urlopen(BASE, timeout=5):
                break
        except (urllib.error.URLError, TimeoutError):
            time.sleep(2)
    else:
        raise TimeoutError("Web did not start")

    with TemporaryDirectory() as directory:
        root = Path(directory)
        sample = root / "reference.mp4"
        sample.write_bytes(media_tool(
            "ffmpeg", "-loglevel", "error",
            "-f", "lavfi", "-i", "color=c=navy:s=360x640:d=2:r=30",
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-movflags", "frag_keyframe+empty_moov", "-f", "mp4", "pipe:1",
        ))
        form = [
            "-F", "source=upload", "-F", f"referenceFile=@{sample};type=video/mp4",
            "-F", "name=Bình Mây", "-F", "description=Bình có nắp vặn.",
            "-F", "price=199.000 đồng", "-F", "pros=Dáng nhỏ gọn.",
            "-F", "cons=Chỉ có màu tím.", "-F", "audience=Người đi làm",
            "-F", "purchase=", "-F", "seconds=30", "-F", "language=vi", "-F", "tone=Chân thật",
        ]
        for color in ("plum", "teal", "coral"):
            image = root / f"{color}.png"
            image.write_bytes(media_tool(
                "ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", f"color=c={color}:s=360x640",
                "-frames:v", "1", "-threads", "1", "-c:v", "png", "-f", "image2pipe", "pipe:1",
            ))
            form.extend(["-F", f"assets=@{image};type=image/png"])
        created = json.loads(subprocess.check_output(
            ["curl", "--silent", "--show-error", "--fail-with-body", BASE + "/api/projects", *form]
        ))
        path = f"/api/projects/{created['id']}"
        project = wait_for_project(path, "review")
        assert project["blueprint"]["sceneCount"] == 1
        script = project["script"]
        script["selected"] = 2
        script["scenes"][1]["overlay"] = "Nắp vặn"
        approval = urllib.request.Request(
            BASE + path,
            data=json.dumps({"action": "render", "script": script}).encode(),
            method="PATCH",
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(approval, timeout=10) as response:
            assert json.load(response)["status"] == "render"

        project = wait_for_project(path, "done")
        assert project["script"]["selected"] == 2
        url = BASE + "/api/media/" + project["output"]
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Range": "bytes=0-99"})) as response:
            assert response.status == 206 and len(response.read()) == 100
        output = root / "output.mp4"
        urllib.request.urlretrieve(url, output)
        info = json.loads(media_tool(
            "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json",
            f"/data/{project['output']}",
        ))
        video = next(stream for stream in info["streams"] if stream["codec_type"] == "video")
        audio = next(stream for stream in info["streams"] if stream["codec_type"] == "audio")
        assert (video["codec_name"], video["width"], video["height"]) == ("h264", 1080, 1920)
        assert video["r_frame_rate"] == "30/1" and video["nb_frames"] == "900"
        assert abs(float(info["format"]["duration"]) - 30) < 0.08
        assert audio["codec_name"] == "aac"
        assert output.stat().st_size == int(info["format"]["size"])
        print("Verified 30-second 1080×1920 H.264/AAC output, 900 frames, and HTTP download.")


if __name__ == "__main__":
    main()
