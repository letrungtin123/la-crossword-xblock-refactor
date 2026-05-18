import pkg_resources
from xblock.core import XBlock
from xblock.fields import Scope, String, Dict, Float, Boolean
from xblock.fragment import Fragment
import json

class CrosswordXBlock(XBlock):
    display_name = String(
        display_name="Display Name",
        help="The name students see.",
        default="Đố vui ô chữ",
        scope=Scope.settings,
    )
    
    # Mảng cấu hình từ vựng (Chứa luôn answer)
    crossword_data = Dict(
        display_name="Crossword Data Configuration",
        help="JSON holding the crossword grid config.",
        default={
            "words": [],
            "keyword_coordinates": []
        },
        scope=Scope.settings,
    )

    score = Float(
        default=0.0,
        scope=Scope.user_state,
    )
    
    completed = Boolean(
        default=False,
        scope=Scope.user_state,
    )

    has_score = True
    icon_class = 'problem'

    def resource_string(self, path):
        """Đọc file tài nguyên (HTML/JS/CSS)."""
        data = pkg_resources.resource_string(__name__, path)
        return data.decode("utf8")

    def student_view(self, context=None):
        """
        Dành cho LMS hoặc Studio Preview.
        Vì game này được render hoàn toàn bằng FE 5173, ta chỉ trả về placeholder.
        """
        html = f"""
        <div style="padding: 20px; text-align: center; background: #f0f0f0; border-radius: 8px;">
            <h3>{self.display_name}</h3>
            <p><i>⚠️ Game này được thiết kế để hiển thị độc quyền trên App React Frontend.</i></p>
            <p>Vui lòng xem trước trên hệ thống Frontend 5173.</p>
        </div>
        """
        return Fragment(html)

    def studio_view(self, context=None):
        """
        Giao diện CMS dành cho giáo viên nhập JSON.
        """
        html = self.resource_string("static/html/studio_view.html")
        data_json = json.dumps(self.crossword_data).replace("'", "&#39;")
        frag = Fragment(html.format(self=self, data_json=data_json))
        frag.add_javascript(self.resource_string("static/js/studio_view.js"))
        frag.initialize_js('CrosswordStudioView')
        return frag

    @XBlock.json_handler
    def studio_submit(self, data, suffix=''):
        """
        Tiếp nhận Data từ Studio và lưu thẳng vào MongoDB.
        """
        display_name = data.get('display_name')
        if display_name is not None:
             self.display_name = display_name
             
        crossword_data_json = data.get('crossword_data')
        if crossword_data_json is not None:
             try:
                 parsed_data = json.loads(crossword_data_json)
                 self.crossword_data = parsed_data
             except ValueError:
                 return {"result": "error", "message": "Sai định dạng JSON."}
             
        return {"result": "success"}

    def student_view_data(self, context=None):
        """
        Output cho API /api/courses/v1/blocks/ (Sử dụng bởi FE React).
        BẮT BUỘC KHÔNG ĐƯỢC CHỨA ANSWER.
        """
        out_data = {
            "display_name": self.display_name,
            "completed": self.completed,
            "score": self.score,
            "words": [],
            "keyword_coordinates": self.crossword_data.get("keyword_coordinates", [])
        }
        
        words = self.crossword_data.get("words", [])
        for word in words:
            safe_word = {}
            safe_word["id"] = word.get("id")
            safe_word["clue"] = word.get("clue")
            safe_word["hint"] = word.get("hint", "")
            safe_word["row"] = word.get("row")
            safe_word["col"] = word.get("col")
            safe_word["direction"] = word.get("direction")
            
            # CẤM SỬ DỤNG TOÁN TỬ 3 NGÔI (Theo quy ước)
            answer_text = word.get("answer")
            if answer_text is not None:
                # Đếm độ dài chữ để React vẽ đủ số lượng ô vuông
                safe_word["length"] = len(str(answer_text).replace(" ", ""))
            else:
                safe_word["length"] = 0
                
            out_data["words"].append(safe_word)
            
        return out_data

    @XBlock.json_handler
    def submit_answers(self, data, suffix=''):
        """
        Chấm điểm đáp án. React ném payload: {"answers": {"1": "GIUPDO", "2": "ANH"}}
        """
        student_answers = data.get("answers", {})
        db_words = self.crossword_data.get("words", [])
        
        is_correct = True
        
        for word in db_words:
            word_id = str(word.get("id"))
            expected = str(word.get("answer", "")).upper()
            
            provided = student_answers.get(word_id)
            if provided is not None:
                provided = str(provided).upper()
            else:
                provided = ""
                
            if provided != expected:
                is_correct = False
                break
                
        if is_correct:
            if not self.completed:
                self.completed = True
                self.score = 1.0
                self.runtime.publish(self, 'grade', {'value': 1.0, 'max_value': 1.0})
            return {"status": "correct", "message": "Chúc mừng bạn đã hoàn thành."}
        else:
            return {"status": "incorrect", "message": "Sai đáp án, vui lòng thử lại."}
