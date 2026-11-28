import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend import emotion, forms, llm


def require(condition, message):
    if not condition:
        raise AssertionError(message)


english = emotion.detect_emotion('I am confused. Please explain this again.', 'English')
telugu = emotion.detect_emotion('చిరాకు వస్తోంది, ఏదీ పని చేయడం లేదు', 'Telugu')
hindi = emotion.detect_emotion('मुझे चिंता हो रही है, क्या होगा?', 'Hindi')

require(english['emotion'] == 'confused', 'English confusion detection failed')
require(telugu['emotion'] == 'frustrated', 'Telugu frustration detection failed')
require(hindi['emotion'] == 'worried', 'Hindi worry detection failed')
require(english['pace'] < 1, 'Confusion should slow speech')
require(english['ack'], 'Emotion acknowledgement is missing')

status = llm.model_status()
require({'active', 'available', 'preferred'} <= status.keys(), 'Model status is incomplete')

values = {'full_name': 'Asha Rao'}
history = [
    {
        'role': 'assistant',
        'text': 'Mobile number is empty.',
        'validation_issues': [
            {'field': 'mobile', 'label': 'Mobile number', 'type': 'required', 'message': 'This field is still empty.'}
        ],
    }
]
update = forms.converse(
    'My mobile number is 9876543210',
    'learner-licence',
    values,
    'English',
    history,
)
require(update['intent'] == 'field_update', 'Field update intent failed')
require(update['values']['mobile'] == '9876543210', 'Mobile extraction failed')
require('valid now' in update['text'], 'Validation repair confirmation failed')
require(update['submitted'] is False, 'Voice agent must never submit')
require(update['progress']['filled'] >= 2, 'Progress tracking failed')
require(update['emotion'] == 'neutral', 'Unexpected emotion label')

explanation = forms.converse(
    'Can you explain this field?',
    'learner-licence',
    values,
    'Telugu',
)
require(explanation['intent'] == 'field_explanation', 'Field explanation intent failed')
require(re.search(r'[\u0c00-\u0c7f]', explanation['text']), 'Field explanation must be in Telugu')
require(explanation['submitted'] is False, 'Field explanation must never submit')

review = forms.converse(
    'Let us review my answers before I finish.',
    'learner-licence',
    values,
    'English',
)
require(review['intent'] == 'review', 'Review intent failed')
require(review['requires_review'] is True, 'Review state was not requested')
require(review['submitted'] is False, 'Review must never submit')

print('agent_eval=passed')
