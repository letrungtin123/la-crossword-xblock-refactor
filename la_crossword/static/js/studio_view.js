function CrosswordStudioView(runtime, element) {
    var handlerUrl = runtime.handlerUrl(element, 'studio_submit');

    var $displayName = $(element).find('#crossword-display-name');
    var $keywordCol = $(element).find('#crossword-keyword-col');
    var $listContainer = $(element).find('#word-list-container');
    var $previewGrid = $(element).find('#live-preview-grid');
    var $errorMsg = $(element).find('#crossword-error-message');
    var $dataBridge = $(element).find('#crossword-data-bridge');

    var state = {
        words: [],
        keyword_coordinates: []
    };

    // Load initial data
    var rawData = $dataBridge.attr('data-raw');
    if (rawData) {
        try {
            var parsed = JSON.parse(rawData);
            if (parsed.words) {
                state.words = parsed.words;
            }
            if (parsed.keyword_coordinates && parsed.keyword_coordinates.length > 0) {
                $keywordCol.val(parsed.keyword_coordinates[0].col || 0);
            }
        } catch (e) {
            console.error("Lỗi parse data ban đầu", e);
        }
    }

    function renderForm() {
        $listContainer.empty();
        if (state.words.length === 0) {
            $listContainer.append('<p style="color:#666;">Chưa có từ khóa nào. Bấm "+ Thêm hàng" để bắt đầu.</p>');
        }

        state.words.forEach(function(word, index) {
            word.clue = word.clue || '';
            word.answer = word.answer || '';
            word.col = word.col || 0;
            
            var html = `
                <div class="word-card" style="background: #fff; padding: 15px; border: 1px solid #ddd; border-radius: 4px; position: relative;">
                    <div style="display: flex; gap: 10px; margin-bottom: 10px;">
                        <input type="text" class="clue-input" data-index="${index}" value="${word.clue}" placeholder="Câu hỏi gợi ý..." style="flex: 2; padding: 6px; border: 1px solid #ccc; border-radius: 4px;">
                        <input type="text" class="answer-input" data-index="${index}" value="${word.answer}" placeholder="DAPAN (Viết liền không dấu)" style="flex: 1; padding: 6px; border: 1px solid #ccc; border-radius: 4px; text-transform: uppercase;">
                    </div>
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <label style="font-size: 0.9rem;">Căn lề cột (Thụt hàng):</label>
                        <input type="number" class="col-input" data-index="${index}" value="${word.col}" min="0" style="width: 60px; padding: 4px; border: 1px solid #ccc;">
                        <span style="flex: 1;"></span>
                        <button type="button" class="btn-delete" data-index="${index}" style="background: #dc3545; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer;">Xóa</button>
                    </div>
                </div>
            `;
            $listContainer.append(html);
        });

        // Binding events
        $listContainer.find('.clue-input').on('input', function() {
            var idx = $(this).data('index');
            state.words[idx].clue = $(this).val();
        });
        
        $listContainer.find('.answer-input').on('input', function() {
            var idx = $(this).data('index');
            // Force uppercase and remove non-alphas if necessary, simple approach:
            var val = $(this).val().toUpperCase().replace(/[^A-ZĐ]/g, '');
            state.words[idx].answer = val;
            $(this).val(val);
            renderPreview();
        });

        $listContainer.find('.col-input').on('input', function() {
            var idx = $(this).data('index');
            state.words[idx].col = parseInt($(this).val()) || 0;
            renderPreview();
        });

        $listContainer.find('.btn-delete').on('click', function() {
            var idx = $(this).data('index');
            state.words.splice(idx, 1);
            // Re-assign ids and rows properly after deletion
            state.words.forEach(function(w, i) {
                w.id = i + 1;
                w.row = i;
            });
            renderForm();
            renderPreview();
        });
    }

    function renderPreview() {
        $previewGrid.empty();
        var keywordCol = parseInt($keywordCol.val()) || 0;
        
        if (state.words.length === 0) {
            $previewGrid.append('<p style="color:#999; margin-top:50px;">Bản xem trước lưới ô chữ</p>');
            return;
        }

        var tableHtml = '<table style="border-collapse: collapse; border-spacing: 0;">';
        
        state.words.forEach(function(word) {
            tableHtml += '<tr>';
            var answerStr = word.answer || '';
            var startCol = word.col || 0;
            
            // Vẽ những khoảng trống đệm phía trước cột offset
            for (var i = 0; i < startCol; i++) {
                tableHtml += '<td style="width: 30px; height: 30px; border: 1px solid transparent;"></td>';
            }
            
            // Vẽ các khối vuông chứa từng ký tự của đáp án
            for (var c = 0; c < answerStr.length; c++) {
                var isKeywordCell = (startCol + c === keywordCol);
                
                // Tránh lỗi dùng toán tử 3 ngôi (Ternary Operator)
                var bgColor = '#ffffff';
                var textColor = '#000000';
                
                if (isKeywordCell) {
                    bgColor = '#0075b4';
                    textColor = '#ffffff';
                }
                
                var cellHtml = `<td style="width: 30px; height: 30px; border: 1px solid #333; text-align: center; font-weight: bold; font-family: sans-serif; background: ${bgColor}; color: ${textColor};">${answerStr[c]}</td>`;
                tableHtml += cellHtml;
            }
            tableHtml += '</tr>';
        });
        
        tableHtml += '</table>';
        $previewGrid.append(tableHtml);
    }

    // Các nút điều khiển Form chính
    $(element).find('#btn-add-word').on('click', function() {
        state.words.push({
            id: state.words.length + 1,
            clue: '',
            answer: '',
            row: state.words.length,
            col: 0,
            direction: 'across'
        });
        renderForm();
        renderPreview();
    });

    $keywordCol.on('input', function() {
        renderPreview();
    });

    $(element).find('.save-button').bind('click', function() {
        // Gom dữ liệu Keyword Coordinates cho chuẩn mảng cấu hình backend
        var kwCol = parseInt($keywordCol.val()) || 0;
        var kwCoords = [];
        state.words.forEach(function(w, r) {
            kwCoords.push({ row: r, col: kwCol });
        });
        
        var payloadData = {
            words: state.words,
            keyword_coordinates: kwCoords
        };

        var params = {
            'display_name': $displayName.val(),
            'crossword_data': JSON.stringify(payloadData)
        };

        $.ajax({
            type: "POST",
            url: handlerUrl,
            data: JSON.stringify(params),
            success: function(response) {
                if (response.result !== "success") {
                    $errorMsg.text(response.message || "Lỗi không xác định");
                    $errorMsg.show();
                } else {
                    $errorMsg.hide();
                    runtime.notify('save', {state: 'end'});
                }
            },
            error: function(jqXHR, textStatus, errorThrown) {
                var message = "Lỗi kết nối Server: " + errorThrown;
                $errorMsg.text(message);
                $errorMsg.show();
            }
        });
    });

    $(element).find('.cancel-button').bind('click', function() {
        runtime.notify('cancel', {});
    });

    // Hiển thị giao diện lúc vừa vào
    renderForm();
    renderPreview();
}
